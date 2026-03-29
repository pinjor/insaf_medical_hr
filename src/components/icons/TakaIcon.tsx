import { LucideProps } from "lucide-react";

export const TakaIcon = ({ className, ...props }: LucideProps) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      {...props}
    >
      {/* Taka symbol (৳) representation */}
      <text
        x="12"
        y="18"
        fontSize="20"
        fontWeight="bold"
        textAnchor="middle"
        dominantBaseline="middle"
        fontFamily="Arial, sans-serif"
      >
        ৳
      </text>
    </svg>
  );
};
