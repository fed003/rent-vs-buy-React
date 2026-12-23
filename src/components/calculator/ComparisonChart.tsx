import { useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { BuyMonthlyData, RentMonthlyData, filterData } from '@/utils/calculations';
import { formatCurrency, dfltMargins } from '@/utils/visualizations';
import CustomTooltip from '@/components/ui/CustomTooltip';
import ChartContainer, { LegendItem } from './ChartContainer';

interface ComparisonChartProps {
  buyData: BuyMonthlyData[] | null;
  rentData: RentMonthlyData[] | null;
}

interface Series {
  key: string;
  name: string;
  color: string;
}

const netSeries: Series[] = [
  { key: 'buyFinal', name: 'Buy, after deductions and capital-gains tax', color: '#2563eb' },
  { key: 'rentAfterGainsTax', name: 'Rent, after capital-gains tax', color: '#c76838' },
  { key: 'buyBeforeTax', name: 'Buy, before tax', color: '#82ca9d' },
  { key: 'rentBeforeTax', name: 'Rent, before tax', color: '#ff8042' },
  { key: 'buyAfterGainsTax', name: 'Buy, after capital-gains tax', color: '#686868' },
  { key: 'buyPlusDeductions', name: 'Buy, plus tax deductions', color: '#8884d8' },
];

const hiddenByDefault: Record<string, boolean> = {
  buyBeforeTax: true,
  rentBeforeTax: true,
  buyAfterGainsTax: true,
  buyPlusDeductions: true,
};

const paymentSeries: Series[] = [
  { key: 'buyMonthlyTotal', name: 'Buy monthly payment', color: '#82ca9d' },
  { key: 'rentMonthlyTotal', name: 'Rent monthly payment', color: '#ff8042' },
];

const ComparisonChart = ({ buyData, rentData }: ComparisonChartProps) => {
  const timeUnit = 'years';
  const [hidden, setHidden] = useState<Record<string, boolean>>(hiddenByDefault);

  const toggle = (key: string) => {
    setHidden((current) => ({ ...current, [key]: !current[key] }));
  };

  const displayData = !buyData || !rentData
    ? []
    : buyData.map((buyMonth, index) => {
        const rentMonth = rentData[index];
        return {
          month: index + 1,
          year: Math.floor(index / 12) + 1,
          buyBeforeTax: buyMonth.netValue,
          buyPlusDeductions: buyMonth.netValueAfterDeductions,
          buyAfterGainsTax: buyMonth.netValueAfterTax,
          buyFinal: buyMonth.netValueAfterTaxes,
          rentBeforeTax: rentMonth.netValue,
          rentAfterGainsTax: rentMonth.netValueAfterTax,
          buyMonthlyTotal: buyMonth.totalMonthly,
          rentMonthlyTotal: rentMonth.totalMonthly,
        };
      });

  const yearlyData = filterData(displayData);

  const legend = (series: Series[]) => (
    <>
      {series.map((item) => (
        <LegendItem
          key={item.key}
          color={item.color}
          label={item.name}
          active={!hidden[item.key]}
          onToggle={() => toggle(item.key)}
        />
      ))}
    </>
  );

  const lines = (series: Series[]) =>
    series.map((item) => (
      <Line
        key={item.key}
        type="monotone"
        dataKey={item.key}
        name={item.name}
        stroke={item.color}
        strokeWidth={1.5}
        dot={false}
        hide={!!hidden[item.key]}
      />
    ));

  return (
    <div className="grid grid-cols-1 gap-4">
      <ChartContainer
        title="Net Value Comparison"
        legend={legend(netSeries)}
        headerContent={
          <p className="text-sm text-muted-foreground max-w-3xl">
            The chart opens on the final pair. Buy adds the mortgage and property-tax savings and subtracts capital-gains tax. Rent subtracts capital-gains tax. Click a label to show the before-tax lines or either tax piece on its own.
          </p>
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={timeUnit === 'years' ? yearlyData : displayData}
            margin={dfltMargins}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey={timeUnit === 'years' ? 'year' : 'month'}
              label={{
                value: timeUnit === 'years' ? 'Years' : 'Months',
                position: 'bottom',
                offset: 0,
                fontSize: 12,
              }}
              tick={{ fontSize: 12 }}
            />
            <YAxis
              tickFormatter={formatCurrency}
              width={65}
              tick={{ fontSize: 12 }}
            />
            <Tooltip content={(props) => <CustomTooltip {...props} timeUnit={timeUnit} />} />
            {lines(netSeries)}
          </LineChart>
        </ResponsiveContainer>
      </ChartContainer>

      <ChartContainer
        title="Monthly Payments Over Time"
        legend={legend(paymentSeries)}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={timeUnit === 'years' ? yearlyData : displayData}
            margin={dfltMargins}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey={timeUnit === 'years' ? 'year' : 'month'}
              label={{
                value: timeUnit === 'years' ? 'Years' : 'Months',
                position: 'bottom',
                offset: 0,
                fontSize: 12,
              }}
              tick={{ fontSize: 12 }}
            />
            <YAxis
              tickFormatter={formatCurrency}
              width={65}
              tick={{ fontSize: 12 }}
            />
            <Tooltip content={(props) => <CustomTooltip {...props} timeUnit={timeUnit} />} />
            {lines(paymentSeries)}
          </LineChart>
        </ResponsiveContainer>
      </ChartContainer>
    </div>
  );
};

export default ComparisonChart;
