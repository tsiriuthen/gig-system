"use client";

import { useState } from "react";
import { refreshBadges } from "../session/session";
import { actionMessage, type ApplicantAction, type Notice } from "./actions";
import { actionError, runAction } from "./api";
import { useNotice } from "./Notice";
import type { Applicant } from "./types";

/**
 * Sends an action to the API, then hands back the application as the API now has it, and
 * says what happened in the corner. Shared by the list's drawer and the full page.
 */
export function useApplicantActions(managers: Record<string, string>, onDone: (updated: Applicant) => void) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useNotice();

  const run = async (before: Applicant, action: ApplicantAction) => {
    setBusy(true);
    setNotice(null);
    try {
      const { applicant, pinEmailSent } = await runAction(before.id, action);
      onDone(applicant);
      let result: Notice = { text: actionMessage(action, before, managers), tone: "success" };
      if (pinEmailSent === false) {
        result = action.type === "approve"
          ? { text: `รับ${before.firstName} ${before.lastName}แล้ว แต่ส่งอีเมลตั้ง PIN ไม่สำเร็จ กดส่งใหม่ได้`, tone: "warning" }
          : { text: "ส่งอีเมลตั้ง PIN ไม่สำเร็จ ลองใหม่อีกครั้ง", tone: "error" };
      }
      setNotice(result);
      void refreshBadges();
    } catch (e) {
      setNotice({ text: actionError(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return { busy, notice, run };
}
