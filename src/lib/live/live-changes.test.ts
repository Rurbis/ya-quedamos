import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listenForChanges, type LiveClient } from "./live-changes";

type Status = "SUBSCRIBED" | "CHANNEL_ERROR" | "TIMED_OUT" | "CLOSED";

/** Stands in for the connection: the tests say what the server does. */
class FakeChannel {
  status: (status: Status) => void = () => undefined;
  message: () => void = () => undefined;
  constructor(
    readonly topic: string,
    readonly options: unknown,
  ) {}
  on(_type: string, _filter: { event: string }, listener: () => void) {
    this.message = listener;
    return this;
  }
  subscribe(listener: (status: Status) => void) {
    this.status = listener;
    return this;
  }
}

function fakeClient() {
  const opened: FakeChannel[] = [];
  const log: string[] = [];
  const client = {
    realtime: {
      setAuth: vi.fn(async () => undefined),
      disconnect: async () => {
        log.push("disconnect");
        return "ok";
      },
    },
    channel(topic: string, options: unknown) {
      log.push("open");
      const channel = new FakeChannel(topic, options);
      opened.push(channel);
      return channel;
    },
    removeChannel: async () => {
      log.push("remove");
      return "ok";
    },
  };
  return { client: client as unknown as LiveClient, setAuth: client.realtime.setAuth, opened, log };
}

const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
const phone = { onLine: true };

function show(visibilityState: "visible" | "hidden") {
  page.visibilityState = visibilityState;
  page.dispatchEvent(new Event("visibilitychange"));
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe("listenForChanges", () => {
  let stop: () => void = () => undefined;
  const onChange = vi.fn();

  /** Starts to listen, lets the server accept it and forgets the question that follows. */
  async function listen(fake = fakeClient()) {
    stop = listenForChanges(fake.client, "ana", onChange);
    await wait(0);
    fake.opened.at(-1)?.status("SUBSCRIBED");
    await wait(300);
    onChange.mockClear();
    return fake;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    page.visibilityState = "visible";
    phone.onLine = true;
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("navigator", phone);
    onChange.mockClear();
  });

  afterEach(async () => {
    stop();
    await wait(0);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("joins the private channel of the person, once the server knows who they are", async () => {
    const { opened, setAuth } = await listen();
    expect(setAuth).toHaveBeenCalledOnce();
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({
      topic: "person:ana",
      options: { config: { private: true } },
    });
    await wait(60_000);
    expect(onChange, "nothing happened, so nothing is asked").not.toHaveBeenCalled();
  });

  it("asks for what changed between opening the screen and hearing", async () => {
    const fake = fakeClient();
    stop = listenForChanges(fake.client, "ana", onChange);
    await wait(1_000);
    expect(onChange).not.toHaveBeenCalled();
    fake.opened[0]?.status("SUBSCRIBED");
    await wait(300);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("asks once for several changes that arrive together", async () => {
    const { opened } = await listen();
    opened[0]?.message();
    await wait(100);
    opened[0]?.message();
    expect(onChange).not.toHaveBeenCalled();
    await wait(300);
    expect(onChange).toHaveBeenCalledOnce();
    opened[0]?.message();
    await wait(300);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("asks for what it missed when the library connects again", async () => {
    const { opened } = await listen();
    opened[0]?.status("CHANNEL_ERROR");
    opened[0]?.status("SUBSCRIBED");
    await wait(300);
    expect(onChange).toHaveBeenCalledOnce();
    expect(opened).toHaveLength(1);
  });

  it("opens the channel again when the server closes it", async () => {
    const { opened } = await listen();
    opened[0]?.status("CLOSED");
    await wait(5_000);
    expect(opened).toHaveLength(2);
    opened[1]?.status("SUBSCRIBED");
    await wait(300);
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("does not trust the connection after a while in the background", async () => {
    const { opened, log } = await listen();
    show("hidden");
    await wait(5_000);
    show("visible");
    await wait(0);
    // The socket goes first: a dead one never answers that the channel closed.
    expect(log).toEqual(["open", "disconnect", "remove", "open"]);
    opened[0]?.status("CLOSED");
    opened[1]?.status("SUBSCRIBED");
    await wait(300);
    expect(onChange).toHaveBeenCalledOnce();
    await wait(60_000);
    expect(opened, "the closing of the old one means nothing").toHaveLength(2);
  });

  it("keeps the connection after a glance at something else", async () => {
    const { opened } = await listen();
    show("hidden");
    await wait(4_000);
    show("visible");
    await wait(1_000);
    expect(opened).toHaveLength(1);
  });

  it("connects again when the internet returns, once", async () => {
    const { opened } = await listen();
    show("hidden");
    await wait(10_000);
    show("visible");
    window.dispatchEvent(new Event("online"));
    await wait(0);
    expect(opened).toHaveLength(2);
  });

  it("asks from time to time while it cannot hear", async () => {
    const { opened } = await listen();
    opened[0]?.status("CHANNEL_ERROR");
    await wait(20_000);
    expect(onChange).toHaveBeenCalledOnce();

    phone.onLine = false;
    await wait(20_000);
    phone.onLine = true;
    page.visibilityState = "hidden";
    await wait(20_000);
    expect(onChange, "not without internet, nor when nobody looks").toHaveBeenCalledOnce();
  });

  it("tries later if it could not find out who the person is", async () => {
    const fake = fakeClient();
    fake.setAuth.mockRejectedValueOnce(new Error("no internet"));
    stop = listenForChanges(fake.client, "ana", onChange);
    await wait(1_000);
    expect(fake.opened).toHaveLength(0);
    await wait(5_000);
    expect(fake.opened).toHaveLength(1);
  });

  it("goes quiet when the screen closes, and the next one waits for the channel to close", async () => {
    const fake = await listen();
    fake.opened[0]?.message();
    stop();
    await listen(fake);
    expect(fake.log).toEqual(["open", "remove", "open"]);
    await wait(1_000);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not open anything if the screen closed before it could", async () => {
    const fake = fakeClient();
    listenForChanges(fake.client, "ana", onChange)();
    await wait(60_000);
    expect(fake.opened).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });
});
