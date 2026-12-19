// Zod schemas for forms. Each field reuses the checks in rules.js, which mirror the server.
import * as z from 'zod'; // lets the build drop the parts of zod that are not used
import { checkConfirm, checkEmail, checkName, checkPassword, checkUsername, recordErrors } from './rules';

// Turns a rules.js check (returns a message or null) into a Zod refinement.
const rule = (check) =>
  z.string().superRefine((v, ctx) => {
    const msg = check(v);
    if (msg) ctx.addIssue({ code: 'custom', message: msg });
  });

const confirmMatches = (pwKey, confirmKey) => (v, ctx) => {
  const msg = checkConfirm(v[pwKey], v[confirmKey]);
  if (msg) ctx.addIssue({ code: 'custom', message: msg, path: [confirmKey] });
};

export const signUpSchema = z
  .object({
    name: rule(checkName),
    username: rule(checkUsername),
    email: rule(checkEmail),
    password: rule(checkPassword),
    confirm_password: z.string(),
  })
  .superRefine(confirmMatches('password', 'confirm_password'));

export const signInSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your username or email.'),
  password: z.string().min(1, 'Enter your password.'),
});

export const resetRequestSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your username or email.'),
});

export const resetConfirmSchema = z
  .object({ password: rule(checkPassword), confirm_password: z.string() })
  .superRefine(confirmMatches('password', 'confirm_password'));

export const accountSchema = z.object({ name: rule(checkName), username: rule(checkUsername), email: rule(checkEmail) });

export const passwordChangeSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password.'),
    password: rule(checkPassword),
    confirm_password: z.string(),
  })
  .superRefine(confirmMatches('password', 'confirm_password'));

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Enter your password.'),
  confirmation: z.literal('DELETE', { message: 'Type DELETE in capitals to confirm.' }),
});

export const attendanceTargetSchema = z.object({
  attendance_target: z.coerce.number({ message: 'Enter a number.' }).min(50, 'Target must be between 50 and 100.').max(100, 'Target must be between 50 and 100.'),
});

// Academic records: one schema; the rules depend on record_type, so recordErrors does the work.
export const recordSchema = z
  .object({
    record_type: z.string(),
    semester: z.union([z.string(), z.number()]),
    subject: z.string().optional(),
    title: z.string().optional(),
    value: z.union([z.string(), z.number()]).optional(),
    max_value: z.union([z.string(), z.number()]).optional(),
    sgpa: z.union([z.string(), z.number()]).optional(),
    cgpa: z.union([z.string(), z.number()]).optional(),
    completed: z.boolean().optional(),
    recorded_on: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    for (const [path, message] of Object.entries(recordErrors(v.record_type, v))) ctx.addIssue({ code: 'custom', message, path: [path] });
  });

// A student's own project. The API checks the weight cap and the target skills again.
export const customProjectSchema = z.object({
  custom_title: z.string().trim().min(1, 'Enter a project title.').max(160, 'Keep the title under 160 characters.'),
  evidence_url: z.union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Enter a full URL, starting with https://' }).max(500, 'Keep the link under 500 characters.')], { error: 'Enter a full URL, starting with https://' }),
  skill_ids: z.array(z.number()).min(1, 'Choose at least one skill.'),
  evidence_weight: z.string().refine((v) => Number(v) > 0 && Number(v) <= 0.5, 'Choose a weight of 0.5 or less.'),
  status: z.enum(['planned', 'in_progress', 'completed']),
});

export const evidenceLinkSchema = customProjectSchema.pick({ evidence_url: true });
