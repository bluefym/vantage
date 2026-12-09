// react-hook-form fields on the shadcn Form primitives: real <label>s, described errors.
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export function TextField({ control, name, label, description, className, textarea = false, ...inputProps }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className={className}>
          <FormLabel>{label}</FormLabel>
          <FormControl>{textarea ? <Textarea className="min-h-24" {...field} value={field.value ?? ''} {...inputProps} /> : <Input {...field} value={field.value ?? ''} {...inputProps} />}</FormControl>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

// Copies server field errors ({ fields: { email: '...' } }) onto the form.
export function applyServerErrors(form, err) {
  for (const [k, message] of Object.entries(err?.fields || {})) form.setError(k, { type: 'server', message });
}
