import { useToast } from "@/components/ui/use-toast";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";

export function Toaster() {
  const { toasts, remove } = useToast();

  return (
    <ToastProvider>
      <ToastViewport>
        {/*
          Newest last so the stack grows downward from the top edge, which keeps an
          arriving alert next to the one before it instead of pushing it away.
        */}
        {[...toasts].reverse().map(({ id, title, description, action, open, ...props }) => (
          <Toast key={id} data-state={open ? "open" : "closed"} {...props}>
            <div className="min-w-0">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {action}
              {/* remove(), not dismiss(): the user asked for it gone, so it goes. */}
              <ToastClose onClick={() => remove(id)} />
            </div>
          </Toast>
        ))}
      </ToastViewport>
    </ToastProvider>
  );
}
