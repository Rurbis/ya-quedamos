import type { Query } from "@/lib/data/query-cache";
import {
  loadInvites,
  loadOwnJoinRequests,
  openInvite,
  type Invitation,
  type Invite,
  type OwnJoinRequest,
} from "@/lib/invitations/invitations";
import { createClient } from "@/lib/supabase/client";

export const invitesQuery = (planId: string): Query<Invite[]> => ({
  key: `invites:${planId}`,
  load: () => loadInvites(createClient(), planId),
});

/** Null when the link does not work. */
export const invitationQuery = (token: string): Query<Invitation | null> => ({
  key: `invitation:${token}`,
  load: () => openInvite(createClient(), token),
});

export const ownJoinRequestsQuery: Query<OwnJoinRequest[]> = {
  key: "join-requests",
  load: () => loadOwnJoinRequests(createClient()),
};
