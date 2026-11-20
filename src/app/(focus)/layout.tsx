/** Focus mode: full-screen study without the app's navigation chrome. */
export default function FocusLayout({ children }: LayoutProps<"/">) {
  return <div className="min-h-dvh bg-background">{children}</div>;
}
