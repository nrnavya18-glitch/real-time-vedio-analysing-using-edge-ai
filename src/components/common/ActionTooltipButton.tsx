import { Button, type ButtonProps } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface ActionTooltipButtonProps extends ButtonProps {
  disabledReason?: string;
}

export function ActionTooltipButton({
  disabled,
  disabledReason,
  children,
  ...props
}: ActionTooltipButtonProps) {
  if (!disabled || !disabledReason) {
    return (
      <Button disabled={disabled} {...props}>
        {children}
      </Button>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex" tabIndex={0}>
          <Button disabled={true} {...props}>
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{disabledReason}</TooltipContent>
    </Tooltip>
  );
}
