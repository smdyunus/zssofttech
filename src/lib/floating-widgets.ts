/** Form pages where floating WhatsApp/chat overlap mobile fields. */
export function hideFloatingWidgetsOnMobile(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === '/contact' ||
    pathname === '/register' ||
    pathname.startsWith('/contact/') ||
    pathname.startsWith('/register/')
  );
}
