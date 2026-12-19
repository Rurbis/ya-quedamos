"use client";

import { ChevronRight, UserPlus } from "lucide-react";
import { useState } from "react";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ListCard, ListRow } from "@/components/ui/list";
import { Section } from "@/components/ui/section";
import { describeMember, memberActions } from "@/lib/plans/member-actions";
import { MAX_MEMBERS, currentMembers, type Member } from "@/lib/plans/plans";
import { AddMemberSheet, MemberSheet } from "./member-sheets";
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
  const [adding, setAdding] = useState(false);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = members.find(({ id }) => id === chosenId);

  const canAdd = plan.me.role === "admin" && !plan.isArchived && members.length < MAX_MEMBERS;

  return (
    <Section
      title="Miembros"
      description={`${members.length} de ${MAX_MEMBERS}`}
      action={
        canAdd ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<UserPlus aria-hidden />}
            onClick={() => setAdding(true)}
          >
            Agregar
          </Button>
        ) : null
      }
    >
      <ListCard>
        <ul className="divide-y divide-line">
          {members.map((member) => {
            const canManage = memberActions(plan, member).length > 0;
            return (
              <ListRow
                key={member.id}
                leading={<MemberAvatar member={member} photos={photos} />}
                title={member.name}
                description={describeMember(plan, member)}
                trailing={
                  canManage ? (
                    <ChevronRight aria-hidden className="size-5 text-ink-muted max-xs:hidden" />
                  ) : null
                }
                onSelect={canManage ? () => setChosenId(member.id) : undefined}
              />
            );
          })}
        </ul>
      </ListCard>
      <AddMemberSheet open={adding} onOpenChange={setAdding} />
      <MemberSheet member={chosen} onClose={() => setChosenId(null)} />
    </Section>
  );
}
