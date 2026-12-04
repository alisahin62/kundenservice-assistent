import { z } from "zod";

export const MESSAGE_MAX_LENGTH = 500;

/** Telefonnummer (mind. 6 Ziffern) oder E-Mail-Adresse. */
export function isPhoneOrEmail(value: string): boolean {
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const digits = value.replace(/\D/g, "");
  const isPhone = /^[\d\s+()/-]+$/.test(value) && digits.length >= 6;
  return isEmail || isPhone;
}

export const ContactRequestSchema = z.object({
  name: z.string().trim().min(2, "Bitte geben Sie Ihren Namen an.").max(100),
  contact: z
    .string()
    .trim()
    .max(200)
    .refine(isPhoneOrEmail, "Bitte geben Sie eine Telefonnummer oder E-Mail-Adresse an."),
  message: z
    .string()
    .trim()
    .min(5, "Bitte beschreiben Sie kurz Ihr Anliegen.")
    .max(MESSAGE_MAX_LENGTH, `Höchstens ${MESSAGE_MAX_LENGTH} Zeichen.`),
});

export type ContactRequest = z.infer<typeof ContactRequestSchema>;
