export const options = (...values: string[]) => values.map((value) => ({ value, label: value }));

export type Field = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  value?: string;
  min?: number;
  max?: number;
  step?: string;
};
