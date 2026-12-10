"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
import {
  deleteAccount,
  getDeleteAccountInfo,
  resetAccount,
} from "@/app/api/user-action";
import { signOut } from "@/lib/auth-client";

interface DeleteAccountModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  userEmail: string;
  /** "reset" wipes the data but keeps the account; default "delete". */
  mode?: "delete" | "reset";
}

export default function DeleteAccountModal({
  open,
  setOpen,
  userEmail,
  mode = "delete",
}: DeleteAccountModalProps) {
  const router = useRouter();
  const isReset = mode === "reset";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // The request for getDeleteAccountInfo failed (for example the session is gone
  // and the server answered with a redirect to the login page)
  const [loadFailed, setLoadFailed] = useState(false);
  // undefined until loaded, null if there is no session (it expired). An
  // account with a password confirms with it, one that signed in with GitHub or
  // Google only by typing its email.
  const [info, setInfo] = useState<
    Awaited<ReturnType<typeof getDeleteAccountInfo>> | undefined
  >(undefined);

  useEffect(() => {
    if (!open) return;
    getDeleteAccountInfo()
      .then(setInfo)
      .catch(() => setLoadFailed(true));
  }, [open]);

  const storeName =
    info?.storeSubscription === "apple"
      ? "App Store"
      : info?.storeSubscription === "google"
        ? "Google Play"
        : null;
  const storeUrl =
    info?.storeSubscription === "apple"
      ? "https://apps.apple.com/account/subscriptions"
      : "https://play.google.com/store/account/subscriptions";

  const canSubmit =
    !!info &&
    !loading &&
    (info.hasPassword ? password.length > 0 : email === userEmail);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!info) return;

    if (info.hasPassword) {
      if (!password) {
        setError("Please enter your password to confirm.");
        return;
      }
    } else if (email !== userEmail) {
      setError("Email does not match your account.");
      return;
    }

    setLoading(true);

    try {
      const confirmation = info.hasPassword ? { password } : { email };
      const result = await (isReset ? resetAccount : deleteAccount)(
        confirmation,
      );

      if ("error" in result && result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      if (isReset) {
        setLoading(false);
        handleClose(true);
        toast.success("Your account has been reset.");
        router.refresh();
        return;
      }

      // Account deleted — sign out and redirect to login
      await signOut({
        fetchOptions: { onSuccess: () => router.push("/login") },
      });
    } catch {
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handleClose = (force = false) => {
    if (force || !loading) {
      setOpen(false);
      setEmail("");
      setPassword("");
      setError("");
      setLoadFailed(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => handleClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <DialogTitle className="text-red-600">
                {isReset ? "Reset Account" : "Delete Account"}
              </DialogTitle>
              <DialogDescription className="mt-1">
                This action is permanent and cannot be undone.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mt-2">
          <p className="text-sm font-semibold text-red-800 mb-2">
            ⚠️ Warning — You will permanently lose:
          </p>
          <ul className="text-sm text-red-700 space-y-1 list-disc list-inside">
            <li>All credit cards and bank accounts</li>
            <li>All transactions and invoices</li>
            <li>Categories, spending limits, and savings goals</li>
            {isReset ? (
              <li>
                Your login, subscription and settings are kept; default
                categories are restored
              </li>
            ) : (
              <>
                <li>Your subscription and billing history</li>
                <li>All account data with no possibility of recovery</li>
              </>
            )}
          </ul>
        </div>

        {(info === null || loadFailed) && (
          <div
            role="alert"
            className="text-sm text-red-600 bg-red-50 border border-red-200 p-3 rounded-md mt-2"
          >
            {info === null
              ? `Your session has expired, so your account can't be ${isReset ? "reset" : "deleted"} from here. Please sign in again and try once more.`
              : "Could not load your account. Please check your connection, or sign in again if your session has expired, and try once more."}
          </div>
        )}

        {storeName && !isReset && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-2 text-sm text-amber-800">
            Your subscription is with the {storeName}, and deleting your account
            does not cancel it. Cancel it in the {storeName} first, or you will
            keep being charged.{" "}
            <a
              href={storeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline"
            >
              Manage subscriptions
            </a>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-2">
          {info?.hasPassword ? (
            <>
              <p className="text-sm text-slate-600">
                To confirm, please enter your password.
              </p>

              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="delete-account-password">
                    Password
                  </FieldLabel>
                  <Input
                    id="delete-account-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password to confirm"
                    disabled={loading}
                    autoComplete="current-password"
                  />
                </Field>
              </FieldGroup>
            </>
          ) : info === null || loadFailed ? null : (
            <>
              <p className="text-sm text-slate-600">
                To confirm, please type your email{" "}
                <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
                  {userEmail}
                </span>{" "}
                below.
              </p>

              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="delete-account-email">
                    Email Address
                  </FieldLabel>
                  <Input
                    id="delete-account-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email to confirm"
                    disabled={loading || !info}
                    autoComplete="off"
                  />
                </Field>
              </FieldGroup>
            </>
          )}

          {error && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 p-3 rounded-md">
              {error}
            </div>
          )}

          <div className="flex gap-3 justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleClose()}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit}
              className="bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
            >
              {isReset
                ? loading
                  ? "Resetting…"
                  : "Reset Account"
                : loading
                  ? "Deleting…"
                  : "Permanently Delete Account"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
