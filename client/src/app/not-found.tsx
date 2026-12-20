import { useNavigate } from "react-router";

import { Button } from "@/shared/components/ui/button";

export function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="h-svh">
      <div className="m-auto flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
        <h1 className="font-display text-[7rem] leading-none font-black">
          404
        </h1>
        <span className="font-display text-xl font-bold uppercase">
          Page not found
        </span>
        <p className="text-muted-foreground max-w-sm">
          The page you're looking for doesn't exist or has moved.
        </p>
        <div className="mt-6 flex gap-4">
          <Button variant="outline" onClick={() => navigate(-1)}>
            Go Back
          </Button>
          <Button onClick={() => navigate("/")}>Back to Home</Button>
        </div>
      </div>
    </div>
  );
}
