import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ReactNode } from "react";

interface ChartContainerProps {
  title: string;
  children: ReactNode;
  legend?: ReactNode;
  headerContent?: ReactNode;
}

const ChartContainer = ({ title, children, legend, headerContent }: ChartContainerProps) => {
  return (
    <Card className="p-2 sm:p-6">
      <CardHeader className="p-2 sm:p-6">
        <div className="flex flex-col space-y-2">
          <CardTitle className="text-base sm:text-lg">{title}</CardTitle>
          {headerContent}
        </div>
      </CardHeader>
      <CardContent className="p-2 sm:p-6">
        <div className="space-y-2 sm:space-y-4">
          {legend && (
            <div className="flex flex-wrap gap-2 sm:gap-4 justify-center text-xs sm:text-sm">
              {legend}
            </div>
          )}
          <div className="overflow-x-auto">
            <div className="h-[300px] min-w-[450px] landscape:sm:h-[250px] landscape:md:h-[350px] sm:h-[350px] md:h-[400px] lg:h-[450px] xl:h-[500px]">
              {children}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

// Helper component for consistent legend items. Pass onToggle to make the label show or hide its series.
export const LegendItem = ({
  color,
  label,
  active = true,
  onToggle,
}: {
  color: string;
  label: string;
  active?: boolean;
  onToggle?: () => void;
}) => {
  const className = `flex items-center gap-1 sm:gap-2 ${
    onToggle ? "rounded px-1 py-0.5 hover:bg-accent" : ""
  } ${active ? "" : "opacity-40"}`;
  const content = (
    <>
      <span
        className="w-2 h-2 sm:w-3 sm:h-3 rounded-full border"
        style={{
          backgroundColor: active ? color : "transparent",
          borderColor: color,
        }}
      />
      <span className={active ? "" : "line-through"}>{label}</span>
    </>
  );

  if (!onToggle) {
    return <div className={className}>{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={className}
    >
      {content}
    </button>
  );
};

export default ChartContainer; 