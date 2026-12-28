import type { Query } from "@/lib/data/query-cache";
import {
  loadBlocks,
  loadFriendRequests,
  loadFriends,
  loadFriendSettings,
  loadFriendSuggestions,
  loadPerson,
  openFriendCode,
  type BlockedPerson,
  type Friend,
  type FriendCard,
  type FriendRequests,
  type FriendSettings,
  type FriendSuggestion,
  type PersonProfile,
} from "@/lib/friends/friends";
import { drawQr, type QrDrawing } from "@/lib/friends/qr";
import { createClient } from "@/lib/supabase/client";

export const friendsQuery: Query<Friend[]> = {
  key: "friends",
  load: () => loadFriends(createClient()),
};

export const friendRequestsQuery: Query<FriendRequests> = {
  key: "friend-requests",
  load: () => loadFriendRequests(createClient()),
};

export const friendSuggestionsQuery: Query<FriendSuggestion[]> = {
  key: "friend-suggestions",
  load: () => loadFriendSuggestions(createClient()),
};

export const friendSettingsQuery: Query<FriendSettings> = {
  key: "friend-settings",
  load: () => loadFriendSettings(createClient()),
};

export const blocksQuery: Query<BlockedPerson[]> = {
  key: "blocks",
  load: () => loadBlocks(createClient()),
};

/** Null when there is nothing between them any more. */
export const personQuery = (personId: string): Query<PersonProfile | null> => ({
  key: `person:${personId}`,
  load: () => loadPerson(createClient(), personId),
});

/** Null when the link does not work. */
export const friendCodeQuery = (code: string): Query<FriendCard | null> => ({
  key: `friend-code:${code}`,
  load: () => openFriendCode(createClient(), code),
});

/** The same text always makes the same drawing. */
export const qrQuery = (text: string): Query<QrDrawing> => ({
  key: `qr:${text}`,
  load: () => drawQr(text),
  freshMs: Infinity,
});
