import { useState } from 'react';
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { BuyMonthlyData, RentMonthlyData, filterData } from '@/utils/calculations';
import { formatCurrency } from '@/utils/visualizations';

interface DataTableProps {
  buyData: BuyMonthlyData[];
  rentData: RentMonthlyData[];
}

type ColumnGroup = 'buy' | 'rent' | 'comparison';

interface Column {
  header: string;
  group: ColumnGroup;
  value: (buy: BuyMonthlyData, rent: RentMonthlyData) => number;
}

const columns: Column[] = [
  { group: 'buy', header: 'House value', value: (buy) => buy.houseValue },
  { group: 'buy', header: 'Equity', value: (buy) => buy.equity },
  { group: 'buy', header: 'Mortgage payment', value: (buy) => buy.payment },
  { group: 'buy', header: 'Total monthly', value: (buy) => buy.totalMonthly },
  { group: 'buy', header: 'Cumulative payments', value: (buy) => buy.cumulativePayments },
  { group: 'buy', header: 'Cumulative tax savings', value: (buy) => buy.cumulativeTaxSavings },
  { group: 'buy', header: 'Investment total', value: (buy) => buy.investmentValue },
  { group: 'rent', header: 'Monthly payment', value: (_buy, rent) => rent.totalMonthly },
  { group: 'rent', header: 'Cumulative payments', value: (_buy, rent) => rent.cumulativePayments },
  { group: 'rent', header: 'Investment principal', value: (_buy, rent) => rent.principal },
  { group: 'rent', header: 'Investment interest', value: (_buy, rent) => rent.interestToDate },
  { group: 'rent', header: 'Investment total', value: (_buy, rent) => rent.investmentValue },
  { group: 'comparison', header: 'Buy, after deductions and capital-gains tax', value: (buy) => buy.netValueAfterTaxes },
  { group: 'comparison', header: 'Rent, after capital-gains tax', value: (_buy, rent) => rent.netValueAfterTax },
  { group: 'comparison', header: 'Buy ahead of rent', value: (buy, rent) => buy.netValueAfterTaxes - rent.netValueAfterTax },
  { group: 'comparison', header: 'Buy, before tax', value: (buy) => buy.netValue },
  { group: 'comparison', header: 'Rent, before tax', value: (_buy, rent) => rent.netValue },
  { group: 'comparison', header: 'Buy, after capital-gains tax', value: (buy) => buy.netValueAfterTax },
  { group: 'comparison', header: 'Buy, plus tax deductions', value: (buy) => buy.netValueAfterDeductions },
];

const groups: { id: ColumnGroup; label: string; headerClass: string; edgeClass: string }[] = [
  { id: 'buy', label: 'Buy', headerClass: 'bg-blue-100 dark:bg-blue-950', edgeClass: 'border-l-blue-400' },
  { id: 'rent', label: 'Rent', headerClass: 'bg-orange-100 dark:bg-orange-950', edgeClass: 'border-l-orange-400' },
  { id: 'comparison', label: 'Comparison', headerClass: 'bg-slate-200 dark:bg-slate-800', edgeClass: 'border-l-slate-400' },
];

const rowsFor = <T,>(data: T[], timeUnit: 'years' | 'months'): T[] =>
  timeUnit === 'years' ? filterData(data) : data;

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const DataTable = ({ buyData, rentData }: DataTableProps) => {
  const [timeUnit, setTimeUnit] = useState<'years' | 'months'>('years');
  const buyDisplayData = rowsFor(buyData, timeUnit);
  const rentDisplayData = rowsFor(rentData, timeUnit);
  const periodLabel = timeUnit === 'years' ? 'Year' : 'Month';

  const exportToCsv = () => {
    const headers = [
      periodLabel,
      ...columns.map((column) => {
        const group = groups.find((item) => item.id === column.group);
        return `${group?.label}: ${column.header}`;
      }),
    ];
    const rows = buyDisplayData.map((buyRecord, index) => {
      const rentRecord = rentDisplayData[index];
      return [
        index + 1,
        ...columns.map((column) => column.value(buyRecord, rentRecord)),
      ];
    });
    const csvContent = [headers, ...rows]
      .map((row) => row.map(csvCell).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `buy-vs-rent-${timeUnit}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-start gap-4">
        <div className="space-y-2">
          <Button
            onClick={exportToCsv}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <p className="text-sm text-muted-foreground max-w-3xl">
            Buy and rent columns are the parts of each calculation. The comparison columns match the net value chart. Buy ahead of rent is the final buy result minus the final rent result.
          </p>
        </div>
        <Tabs defaultValue="years" className="w-48 shrink-0" onValueChange={(value) => setTimeUnit(value as 'years' | 'months')}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="years">Years</TabsTrigger>
            <TabsTrigger value="months">Months</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="relative rounded-md border">
        <div className="overflow-x-auto overflow-y-auto min-h-[450px] h-[calc(100vh-250px)]">
          <table className="w-full border-collapse text-sm table-striped table-hover">
            <thead className="sticky top-0 z-20">
              <tr>
                <th
                  rowSpan={2}
                  scope="col"
                  className="py-3 px-4 text-left font-medium sticky left-0 z-30 bg-gray-200 dark:bg-gray-950"
                >
                  {periodLabel}
                </th>
                {groups.map((group) => (
                  <th
                    key={group.id}
                    colSpan={columns.filter((column) => column.group === group.id).length}
                    scope="colgroup"
                    className={`py-2 px-4 text-center font-semibold border-l-2 ${group.headerClass} ${group.edgeClass}`}
                  >
                    {group.label}
                  </th>
                ))}
              </tr>
              <tr>
                {columns.map((column, index) => {
                  const group = groups.find((item) => item.id === column.group);
                  const startsGroup = index === 0 || columns[index - 1].group !== column.group;
                  return (
                    <th
                      key={column.header}
                      scope="col"
                      className={`py-3 px-4 text-right font-medium align-bottom min-w-[8.5rem] max-w-[12rem] whitespace-normal ${group?.headerClass} ${startsGroup ? `border-l-2 ${group?.edgeClass}` : ''}`}
                    >
                      {column.header}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {buyDisplayData.map((buyRecord, index) => {
                const rentRecord = rentDisplayData[index];
                if (!rentRecord) return null;
                return (
                  <tr key={`${timeUnit}-${index}`}>
                    <td className="py-2 px-4 sticky left-0 z-10 bg-gray-200 dark:bg-gray-950">
                      {index + 1}
                    </td>
                    {columns.map((column, columnIndex) => {
                      const startsGroup = columnIndex === 0 || columns[columnIndex - 1].group !== column.group;
                      const group = groups.find((item) => item.id === column.group);
                      return (
                        <td
                          key={column.header}
                          className={`py-2 px-4 text-right ${startsGroup ? `border-l-2 ${group?.edgeClass}` : ''}`}
                        >
                          {formatCurrency(column.value(buyRecord, rentRecord))}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DataTable;
