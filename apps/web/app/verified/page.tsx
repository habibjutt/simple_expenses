import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Email verified",
  robots: { index: false, follow: false },
};

// Where the link in a verification email ends up when the account was created
// from the mobile app (POST /api/v1/auth/signup). Better Auth adds ?error=...
// when the link is invalid or has expired.
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { error } = await searchParams;
  const failed = !!error;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        {failed ? (
          <TriangleAlert className="h-8 w-8 text-red-600" />
        ) : (
          <CheckCircle2 className="h-8 w-8 text-[#1a9e5c]" />
        )}
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold">
          {failed ? "This link didn't work" : "Your email is verified"}
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          {failed
            ? "The link is invalid or has expired. Go back to the Fixpenses app and ask for a new verification email."
            : "You can close this page and go back to the Fixpenses app to sign in."}
        </p>
      </div>

      <Button asChild variant="outline">
        <Link href="/login">Sign in on the web instead</Link>
      </Button>
    </main>
  );
}
