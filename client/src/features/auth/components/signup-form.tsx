import { Link } from "react-router";

import { useForm } from "react-hook-form";

import { z } from "zod";

import { zodResolver } from "@hookform/resolvers/zod";

import { Lock, Mail, User } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { FormInputWithIcon, FormLabel } from "@/shared/components/ui/form";

import { useSignup } from "../hooks/use-user";

const formSchema = z.object({
  name: z.string().trim().min(2, {
    message: "Please enter your name",
  }),
  email: z.string().email({
    message: "Invalid email address",
  }),
  password: z.string().min(8, {
    message: "Password must be at least 8 characters",
  }),
});

export function SignupForm() {
  const { mutate, isPending } = useSignup();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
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
        <FormLabel htmlFor="name">Name</FormLabel>
        <FormInputWithIcon
          control={form.control}
          name="name"
          autoComplete="name"
          placeholder="Enter your name"
          className="rounded-md py-3"
          icon={<User size={16} />}
        />
      </div>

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
          autoComplete="new-password"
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
        Sign Up
      </Button>
    </form>
  );
}
