"use client";

import type { ComponentProps } from "react";
import { NoticeBell } from "@/components/notifications/notice-bell";
import { AccountMenu } from "@/components/profile/account-menu";
import { TopBar } from "./top-bar";

/**
 * The top bar of every screen of somebody with an account: the bell is always there, next to their
 * photo in the main sections and next to what the screen offers in the others.
 */
export function AppTopBar({ actions, ...props }: ComponentProps<typeof TopBar>) {
  return (
    <TopBar
      {...props}
      actions={
        <>
          <NoticeBell />
          {props.back ? actions : <AccountMenu />}
        </>
      }
    />
  );
}
