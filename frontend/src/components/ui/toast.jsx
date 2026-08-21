import * as React from "react";
import { cva } from "class-variance-authority";
import { XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Alerts drop in from the top centre and leave the same way.
 *
 * Top-centre rather than a corner because the till is used on wide screens where a
 * bottom-right alert sits outside where the cashier is looking. The stack is
 * pointer-events-none so a toast never blocks the control underneath it; only the
 * toast itself and its close button take clicks.
 */
const ToastProvider = ({ children }) => <>{children}</>;

const ToastViewport = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "pointer-events-none fixed inset-x-0 top-0 z-[100] flex max-h-screen flex-col items-center gap-2 p-4",
      className,
    )}
    {...props}
  />
));
ToastViewport.displayName = "ToastViewport";

const toastVariants = cva(
  // Enter and exit are both vertical, so the motion reads as one thing arriving and
  // leaving rather than sliding around the screen.
  "pointer-events-auto relative flex w-full max-w-md items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-sm " +
    "data-[state=open]:animate-in data-[state=open]:slide-in-from-top-4 data-[state=open]:fade-in-0 " +
    "data-[state=closed]:animate-out data-[state=closed]:slide-out-to-top-4 data-[state=closed]:fade-out-0 " +
    "data-[state=open]:duration-200 data-[state=closed]:duration-150",
  {
    variants: {
      variant: {
        default: "bg-blue-50 text-blue-700",
        info: "bg-blue-50 text-blue-700",
        success: "bg-green-50 text-green-700",
        destructive: "bg-red-50 text-red-700",
        warning: "bg-amber-50 text-amber-700",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

const Toast = React.forwardRef(({ className, variant, ...props }, ref) => (
  <div ref={ref} role="status" aria-live="polite" className={cn(toastVariants({ variant }), className)} {...props} />
));
Toast.displayName = "Toast";

const ToastTitle = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("font-medium", className)} {...props} />
));
ToastTitle.displayName = "ToastTitle";

const ToastDescription = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("text-[13px] opacity-80", className)} {...props} />
));
ToastDescription.displayName = "ToastDescription";

/**
 * Closing removes the toast on the spot — no exit animation, no lingering row that
 * keeps shifting the stack after the user has already dismissed it.
 */
const ToastClose = React.forwardRef(({ className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-label="Dismiss"
    className={cn(
      "shrink-0 rounded-full opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-current/40",
      className,
    )}
    {...props}
  >
    <XCircle className="h-[18px] w-[18px]" />
  </button>
));
ToastClose.displayName = "ToastClose";

const ToastAction = React.forwardRef(({ className, ...props }, ref) => (
  <button
    ref={ref}
    className={cn("shrink-0 rounded-lg px-2 py-1 text-[13px] font-semibold underline-offset-2 hover:underline", className)}
    {...props}
  />
));
ToastAction.displayName = "ToastAction";

export {
  ToastProvider,
  ToastViewport,
  Toast,
  ToastTitle,
  ToastDescription,
  ToastClose,
  ToastAction,
};
