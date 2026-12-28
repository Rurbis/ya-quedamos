"use client";

import { useState } from "react";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ListRow } from "@/components/ui/list";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { cx } from "@/lib/cx";
import { queryCache } from "@/lib/data/query-cache";
import { describeWhere, personColor } from "@/lib/friends/describe-friends";
import { askToBeFriends, cancelFriendRequest, type FriendSuggestion } from "@/lib/friends/friends";
import { createClient } from "@/lib/supabase/client";

/** How many show at first. With all of them the list scrolls inside, so one's own link stays near. */
const FIRST = 4;

function Suggestion({
  person: { id, name, requestId, ...where },
  photoUrl,
}: Readonly<{ person: FriendSuggestion; photoUrl?: string }>) {
  const task = useTask();
  const act = (action: () => Promise<string>) =>
    void task.run(async () => {
      const said = await action();
      await queryCache.refresh();
      toast(said);
    });
  return (
    <>
      <ListRow
        leading={<Avatar name={name} colorIndex={personColor(id)} photoUrl={photoUrl} />}
        title={name}
        description={requestId ? "Solicitud enviada" : describeWhere(where)}
        // The same button in both states, so it keeps the focus.
        trailing={
          <Button
            size="sm"
            variant={requestId ? "quiet" : "secondary"}
            aria-label={requestId ? `Cancelar la solicitud a ${name}` : `Agregar a ${name}`}
            loading={task.busy}
            onClick={() =>
              act(async () => {
                if (requestId) {
                  await cancelFriendRequest(createClient(), requestId);
                  return "Cancelaste tu solicitud";
                }
                const state = await askToBeFriends(createClient(), id);
                return state === "friends" ? `${name} y tú ya son amigos` : "Solicitud enviada";
              })
            }
          >
            {requestId ? "Cancelar" : "Agregar"}
          </Button>
        }
      />
      {task.error ? (
        <li className="pb-2">
          <FormError>{task.error}</FormError>
        </li>
      ) : null}
    </>
  );
}

/** People of one's own Plans who are not friends yet, each with the button to add them. */
export function FriendSuggestions({ people }: Readonly<{ people: readonly FriendSuggestion[] }>) {
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? people : people.slice(0, FIRST);
  const photos = usePhotoUrls(shown.map(({ photoPath }) => photoPath));
  if (people.length === 0) return null;
  return (
    <section aria-label="Personas de tus Planes" className="border-b border-line pb-3">
      <h3 className="text-label text-ink">Personas de tus Planes</h3>
      <ul
        className={cx(
          "divide-y divide-line",
          // Four and a half: the one that shows cut says that there are more. The sides are for the focus.
          showsAll && "-mx-1 max-h-[min(18.75rem,50svh)] overflow-y-auto px-1",
        )}
      >
        {shown.map((person) => (
          <Suggestion
            key={person.id}
            person={person}
            photoUrl={person.photoPath ? photos[person.photoPath] : undefined}
          />
        ))}
      </ul>
      {people.length > FIRST ? (
        <Button
          size="sm"
          variant="quiet"
          aria-expanded={showsAll}
          onClick={() => setShowsAll(!showsAll)}
        >
          {showsAll ? "Ver menos" : `Ver a las ${people.length} personas`}
        </Button>
      ) : null}
    </section>
  );
}
