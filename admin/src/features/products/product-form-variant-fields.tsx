"use client";

import type { Control } from "react-hook-form";
import { useFieldArray } from "react-hook-form";

import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";

import { ImageUpload } from "@/components/shared/image-upload";

import type { FormValues } from "@/features/products/product-form-schema";

function SizeRow({
  control,
  variantIndex,
  sizeIndex,
  onRemove,
}: {
  control: Control<FormValues>;
  variantIndex: number;
  sizeIndex: number;
  onRemove: (index: number) => void;
}) {
  return (
    <div className="grid items-end gap-2 sm:grid-cols-6">
      <FormField
        control={control}
        name={`variants.${variantIndex}.sizes.${sizeIndex}.size`}
        render={({ field }) => (
          <FormItem className="sm:col-span-1">
            <FormControl>
              <Input placeholder="Size" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={`variants.${variantIndex}.sizes.${sizeIndex}.stock`}
        render={({ field }) => (
          <FormItem className="sm:col-span-1">
            <FormControl>
              <Input
                type="number"
                placeholder="Stock"
                {...field}
                onChange={(e) => field.onChange(Number(e.target.value))}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={`variants.${variantIndex}.sizes.${sizeIndex}.sku`}
        render={({ field }) => (
          <FormItem className="sm:col-span-1">
            <FormControl>
              <Input placeholder="SKU" {...field} />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={`variants.${variantIndex}.sizes.${sizeIndex}.price`}
        render={({ field }) => (
          <FormItem className="sm:col-span-1">
            <FormControl>
              <Input
                type="number"
                placeholder="Price"
                {...field}
                onChange={(e) =>
                  field.onChange(e.target.value ? Number(e.target.value) : 0)
                }
              />
            </FormControl>
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name={`variants.${variantIndex}.sizes.${sizeIndex}.discountPrice`}
        render={({ field }) => (
          <FormItem className="sm:col-span-1">
            <FormControl>
              <Input
                type="number"
                placeholder="Discount"
                {...field}
                onChange={(e) =>
                  field.onChange(e.target.value ? Number(e.target.value) : 0)
                }
              />
            </FormControl>
          </FormItem>
        )}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => onRemove(sizeIndex)}
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

function SizesFields({
  control,
  variantIndex,
}: {
  control: Control<FormValues>;
  variantIndex: number;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `variants.${variantIndex}.sizes`,
  });

  return (
    <div className="space-y-3">
      <div className="text-sm font-medium">Sizes</div>
      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">No sizes added yet.</p>
      )}
      {fields.map((field, sizeIndex) => (
        <SizeRow
          key={field.id}
          control={control}
          variantIndex={variantIndex}
          sizeIndex={sizeIndex}
          onRemove={remove}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          append({ size: "", stock: 0, sku: "", price: 0, discountPrice: 0 })
        }
      >
        <Plus className="mr-1 size-4" /> Add Size
      </Button>
    </div>
  );
}

function VariantCard({
  control,
  index,
  onRemove,
}: {
  control: Control<FormValues>;
  index: number;
  onRemove: (index: number) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium">
          Variant {index + 1}
        </CardTitle>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onRemove(index)}
        >
          <Trash2 className="size-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            control={control}
            name={`variants.${index}.color`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Color</FormLabel>
                <FormControl>
                  <Input placeholder="e.g. Red" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name={`variants.${index}.colorCode`}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Color Code</FormLabel>
                <FormControl>
                  <Input placeholder="#ff0000" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={control}
          name={`variants.${index}.images`}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Variant Images</FormLabel>
              <FormControl>
                <ImageUpload
                  initialImages={field.value}
                  folder="products/variants"
                  enableEditing
                  onUploadSuccess={(urls) => field.onChange(urls)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <SizesFields control={control} variantIndex={index} />
      </CardContent>
    </Card>
  );
}

export function ProductVariantsFields({
  control,
}: {
  control: Control<FormValues>;
}) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: "variants",
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Variants</h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            append({ color: "", colorCode: "", images: [], sizes: [] })
          }
        >
          <Plus className="mr-1 size-4" /> Add Variant
        </Button>
      </div>

      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">No variants added yet.</p>
      )}

      {fields.map((field, index) => (
        <VariantCard
          key={field.id}
          control={control}
          index={index}
          onRemove={remove}
        />
      ))}
    </div>
  );
}
