import type { ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import type { Sleeve } from "@/lib/sleeves";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icon?: string;
  sleeve?: Sleeve;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  cancelLabel: string;
  /** what the safe button does besides closing */
  onCancel?: () => void;
}

/** "Are you sure", showing what is about to be lost. The safe choice sits closest to the thumb. */
const ConfirmSheet = ({ open, onOpenChange, icon, sleeve, title, children, confirmLabel, onConfirm, cancelLabel, onCancel }: Props) => (
  <Drawer open={open} onOpenChange={onOpenChange}>
    <DrawerContent
      className="inset-x-0 bottom-0 rounded-b-none rounded-t-[32px]"
      style={{ background: sleeve ? `linear-gradient(to bottom, ${sleeve.paper}, hsl(var(--background)) 60%)` : "hsl(var(--background))" }}
      aria-describedby={undefined}
    >
      <div className="px-4 pb-8 pt-6 text-center">
        {icon && <img src={icon} alt="" className="mx-auto mb-3 h-20 w-20 object-contain drop-shadow-lg" />}
        <DrawerTitle className="font-heading text-xl font-bold leading-[1.6]" style={{ color: sleeve?.ink }}>
          {title}
        </DrawerTitle>
        {children && <div className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{children}</div>}
        <div className="mt-6 flex flex-col gap-2">
          <Button
            size="lg"
            variant="destructive"
            className="w-full gap-2"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            <Trash2 className="h-5 w-5" />
            {confirmLabel}
          </Button>
          <Button
            size="lg"
            variant="ghost"
            className="w-full bg-foreground/[0.07]"
            onClick={() => {
              onOpenChange(false);
              onCancel?.();
            }}
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
    </DrawerContent>
  </Drawer>
);

export default ConfirmSheet;
