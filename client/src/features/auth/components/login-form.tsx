import { Link } from "react-router";

import { useForm } from "react-hook-form";

import { z } from "zod";

import { zodResolver } from "@hookform/resolvers/zod";

import { Lock, Mail } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { FormInputWithIcon, FormLabel } from "@/shared/components/ui/form";

import { useLogin } from "../hooks/use-user";

const formSchema = z.object({
  email: z.string().email({
    message: "Invalid email address",
  }),
  password: z.string().min(1, {
    message: "Password can't be empty",
  }),
});

export function LoginForm() {
  const { mutate, isPending } = useLogin();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    mutate(data);
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1">
        <FormLabel htmlFor="email">Email</FormLabel>
        <FormInputWithIcon
          control={form.control}
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          placeholder="Enter your email"
          className="rounded-md py-3"
          icon={<Mail size={16} />}
        />
      </div>

      <div className="space-y-1">
        <div className="flex justify-between">
          <FormLabel htmlFor="password">Password</FormLabel>
          <Link
            to="/forgot-password"
            className="font-body text-brand-orange hover:text-brand-orange/80 text-xs transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <FormInputWithIcon
          control={form.control}
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          className="rounded-md py-3"
          icon={<Lock size={16} />}
        />
      </div>

      <Button
        className="w-full rounded-md hover:scale-100"
        type="submit"
        disabled={isPending}
      >
        Login
      </Button>
    </form>
  );
}
