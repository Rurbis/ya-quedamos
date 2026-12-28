"use client";

import { ChevronRight, UserPlus } from "lucide-react";
import { useState } from "react";
import { InviteSheet } from "@/components/invitations/invite-sheet";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ListCard, ListRow } from "@/components/ui/list";
import { Section } from "@/components/ui/section";
import { describeMember, isSomebodyElse, memberActions } from "@/lib/plans/member-actions";
import { MAX_MEMBERS, currentMembers, type Member } from "@/lib/plans/plans";
import { MemberSheet } from "./member-sheets";
import { usePlan } from "./plan-provider";

/** The photo of a member, their initials, or a dashed circle for somebody without an account. */
export function MemberAvatar({
  member: { name, position, photoPath, userId, status },
  photos,
}: Readonly<{ member: Member; photos: Record<string, string> }>) {
  return (
    <Avatar
      name={name}
      colorIndex={position}
      pending={userId === null && status === "active"}
      photoUrl={photoPath ? photos[photoPath] : undefined}
    />
  );
}

/** Who is in the Plan, and what an admin can do with each one. */
export function PlanMembers() {
  const plan = usePlan();
  const members = currentMembers(plan);
  const photos = usePhotoUrls(members.map(({ photoPath }) => photoPath));
  const [inviting, setInviting] = useState(false);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = members.find(({ id }) => id === chosenId);

  const canInvite = plan.me.role === "admin" && !plan.isReadOnly && members.length < MAX_MEMBERS;

  return (
    <Section
      title="Miembros"
      description={`${members.length} de ${MAX_MEMBERS}`}
      action={
        canInvite ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<UserPlus aria-hidden />}
            onClick={() => setInviting(true)}
          >
            Invitar
          </Button>
        ) : null
      }
    >
      <ListCard>
        <ul className="divide-y divide-line">
          {members.map((member) => {
            // Everybody can see who the others are; an admin can also manage them.
            const opens = isSomebodyElse(plan, member) || memberActions(plan, member).length > 0;
            return (
              <ListRow
                key={member.id}
                leading={<MemberAvatar member={member} photos={photos} />}
                title={member.name}
                description={describeMember(plan, member)}
                trailing={
                  opens ? (
                    <ChevronRight aria-hidden className="size-5 text-ink-muted max-xs:hidden" />
                  ) : null
                }
                onSelect={opens ? () => setChosenId(member.id) : undefined}
              />
            );
          })}
        </ul>
      </ListCard>
      <InviteSheet open={inviting} onOpenChange={setInviting} />
      <MemberSheet member={chosen} onClose={() => setChosenId(null)} />
    </Section>
  );
}
