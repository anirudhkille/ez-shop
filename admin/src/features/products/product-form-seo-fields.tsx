"use client";

import type { Control } from "react-hook-form";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import type { FormValues } from "@/features/products/product-form-schema";

export function ProductSeoFields({
  control,
}: {
  control: Control<FormValues>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">SEO & Accessibility</CardTitle>
        <p className="text-sm text-muted-foreground">
          Improve search previews and make the product image easier to
          understand.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormField
          control={control}
          name="imageAlt"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Image alt text</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Black trail running shoe with a textured sole"
                  maxLength={160}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="seoTitle"
          render={({ field }) => (
            <FormItem>
              <FormLabel>SEO title</FormLabel>
              <FormControl>
                <Input
                  placeholder="Product name | EZ Shop"
                  maxLength={70}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="seoDescription"
          render={({ field }) => (
            <FormItem>
              <FormLabel>SEO description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="A short description for search results"
                  maxLength={160}
                  rows={3}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name="seoKeywords"
          render={({ field }) => (
            <FormItem>
              <FormLabel>SEO keywords</FormLabel>
              <FormControl>
                <Input
                  placeholder="trail runner, running shoe, ez shop"
                  maxLength={300}
                  {...field}
                />
              </FormControl>
              <p className="text-xs text-muted-foreground">
                Separate keywords with commas.
              </p>
              <FormMessage />
            </FormItem>
          )}
        />
      </CardContent>
    </Card>
  );
}
