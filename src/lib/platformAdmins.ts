// Platform admin emails that should be hidden from tenant user lists and counts
export const PLATFORM_ADMIN_EMAILS = [
  "joao.deus@itec.edu.br",
  "joao.aalves0407@gmail.com",
];

export function isPlatformAdminEmail(email: string): boolean {
  return PLATFORM_ADMIN_EMAILS.includes(email.toLowerCase());
}
