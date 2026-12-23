import { useState, useEffect, useRef, ChangeEvent, FormEvent } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import InputWrapper from '@/components/ui/InputWrapper';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp } from "lucide-react";
import { BuyInputs, RentInputs, CalculationInputs, allocateInitialPayment, initialCashInvestment, noteRateAfterPoints, roundToDecimalsString } from '@/utils/calculations';
import { formatCurrency } from '@/utils/visualizations';

type CalculationType = 'buy' | 'rent';

// Downtown 92101 two-bedroom condo. Tax is the FY 2026-27 ad valorem rate on a
// new purchase. Insurance is an HO-6 policy; the HOA master policy covers the
// building. Maintenance is interior upkeep only, so the percent stays blank.
const DEFAULT_CONDO_PRICE = 875000;
const NEW_PURCHASE_TAX_RATE = 0.01253;
const CONDO_INSURANCE_RATE = 0.0008;
const INTERIOR_MAINTENANCE_PER_YEAR = 1200;
const TYPICAL_MAX_DISCOUNT_POINTS = 4;

const condoEstimates = (price: number) => ({
  annualInsurance: roundToDecimalsString(price * CONDO_INSURANCE_RATE, 2),
  propertyTax: roundToDecimalsString(price * NEW_PURCHASE_TAX_RATE, 2),
  maintenanceAmount: roundToDecimalsString(
    price * (INTERIOR_MAINTENANCE_PER_YEAR / DEFAULT_CONDO_PRICE),
    2
  ),
});

interface CalculatorFormProps {
  buyInputValues: BuyInputs | null;
  rentInputValues: RentInputs | null;
  onCalculate: (inputs: CalculationInputs ) => void;
}

const CalculatorForm = ({ buyInputValues, rentInputValues, onCalculate }: CalculatorFormProps) => {
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [calculationType, setCalculationType] = useState<CalculationType>('buy');
  const [totalInitialPayment, setTotalInitialPayment] = useState('');
  const [allocationNote, setAllocationNote] = useState<string | null>(null);

  // Buy inputs state
  const [buyInputs, setBuyInputs] = useState<BuyInputs>(
    buyInputValues
    ? { ...buyInputValues, discountPoints: buyInputValues.discountPoints ?? '0' }
    : {
      housePrice: DEFAULT_CONDO_PRICE.toString(),
      downPaymentType: 'percent',
      downPaymentPercent: '20',
      downPaymentAmount: roundToDecimalsString(DEFAULT_CONDO_PRICE * 0.2, 2),
      mortgageRate: '7.15',
      discountPoints: '0',
      mortgageYears: '30',
      zipcode: '92101',
      appreciationRate: '3',
      ...condoEstimates(DEFAULT_CONDO_PRICE),
      insuranceIncreaseRate: '3',
      propertyTaxIncreaseRate: '2',
      monthlyHOA: '600',
      hoaIncreaseRate: '3',
      buyClosingCostPercent: '2',
      sellClosingCostPercent: '8',
      maintenancePercent: '',
      federalTaxRate: '18',
      stateTaxRate: '7'
    }
  );

  const calculateInitialInvestment = () => {
    const downPayment = parseFloat(buyInputs.downPaymentAmount);
    const housePrice = parseFloat(buyInputs.housePrice);
    const closingCostPercent = parseFloat(buyInputs.buyClosingCostPercent);
    const points = buyInputs.discountPoints.trim() === '' ? 0 : parseFloat(buyInputs.discountPoints);
    if ([downPayment, housePrice, closingCostPercent, points].some((value) => Number.isNaN(value))) {
      return 0;
    }
    return initialCashInvestment(downPayment, housePrice, closingCostPercent, points);
  };

  // Rent inputs state
  const [rentInputs, setRentInputs] = useState<RentInputs>(
    rentInputValues ??
    {
      monthlyRent: '3700',
      rentIncreaseRate: '5',
      rentersInsurance: '200',
      initialInvestment: calculateInitialInvestment().toString(),
      investmentReturnRate: '7'
    }
  );

  // Purchase price present on first render, including a value restored from storage.
  const initialHousePrice = useRef(buyInputs.housePrice);

  // Keep the down payment fields in sync with price. Refresh condo estimates
  // only after the user edits the price, and leave a typed maintenance percent alone.
  useEffect(() => {
    const housePrice = parseFloat(buyInputs.housePrice);

    if (buyInputs.downPaymentType === 'percent') {
      updateDownPayment(buyInputs.downPaymentPercent, 'percent');
    }
    else {
      updateDownPayment(buyInputs.downPaymentAmount, 'amount');
    }

    if (buyInputs.housePrice === initialHousePrice.current) return;
    initialHousePrice.current = buyInputs.housePrice;

    if (!isNaN(housePrice)) {
      setBuyInputs(prev => ({
        ...prev,
        ...condoEstimates(housePrice),
      }));
    }
  }, [buyInputs.housePrice]);

  // Update rent initial investment when down payment changes
  useEffect(() => {
      setRentInputs(prev => ({
        ...prev,
        initialInvestment: calculateInitialInvestment().toString()
      }));
  }, [buyInputs.downPaymentAmount, buyInputs.housePrice, buyInputs.buyClosingCostPercent, buyInputs.discountPoints]);

  const setDownPaymentType = (type: 'percent' | 'amount') => {
    setBuyInputs(prev => ({
      ...prev,
      downPaymentType: type
    }));
  }

  const updateDownPayment = (newValue: string, type: 'percent' | 'amount') => {
    if (!buyInputs.housePrice) return;
    
    let downPaymentAmount: number;
    let downPaymentPercent: number;

    if (type === 'percent') {
      downPaymentPercent = parseFloat(newValue);
      if (isNaN(downPaymentPercent)) return;
      downPaymentAmount = (parseFloat(buyInputs.housePrice) * downPaymentPercent) / 100;
    } else {
      downPaymentAmount = parseFloat(newValue);
      if (isNaN(downPaymentAmount)) return;
      downPaymentPercent = (downPaymentAmount / parseFloat(buyInputs.housePrice)) * 100;
    }

    setBuyInputs(prev => ({
      ...prev,
      downPaymentPercent: roundToDecimalsString(downPaymentPercent, 2),
      downPaymentAmount: roundToDecimalsString(downPaymentAmount, 2),
    }));
  };

  const setDownPaymentPercent = (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    if (buyInputs.downPaymentType !== 'percent') return;
    updateDownPayment(value, 'percent');
  }

  const setDownPaymentAmount = (e: ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    if (buyInputs.downPaymentType !== 'amount') return;
    updateDownPayment(value, 'amount');
  }

  const handleBuyInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setBuyInputs(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleRentInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setRentInputs(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCalculate = (e: FormEvent) => {
    e.preventDefault();
    const inputs: CalculationInputs = {
      buyInputs,
      rentInputs,
    };
    onCalculate(inputs);
  };

  const applyTotalInitialPayment = () => {
    const allocation = allocateInitialPayment(
      parseFloat(totalInitialPayment),
      parseFloat(buyInputs.housePrice),
      parseFloat(buyInputs.buyClosingCostPercent)
    );
    if (!allocation) {
      setAllocationNote('Enter a house price, a closing-cost percent, and a total initial payment first.');
      return;
    }

    setBuyInputs(prev => ({
      ...prev,
      downPaymentType: 'percent',
      downPaymentPercent: '20',
      downPaymentAmount: roundToDecimalsString(allocation.downPayment, 2),
      discountPoints: String(allocation.points),
    }));

    if (allocation.shortfall > 0) {
      setAllocationNote(
        `20% down is ${formatCurrency(allocation.downPayment)} and closing costs are ${formatCurrency(allocation.closingCosts)}. This total is ${formatCurrency(allocation.shortfall)} short, so points are set to 0.`
      );
      return;
    }

    const rounded = allocation.points === 1 ? '1 point' : `${allocation.points} points`;
    setAllocationNote(
      `20% down is ${formatCurrency(allocation.downPayment)}. Closing costs are ${formatCurrency(allocation.closingCosts)}. ${formatCurrency(Math.max(allocation.pointsBudget, 0))} remains for points (${allocation.exactPoints.toFixed(2)}), rounded to ${rounded}. Those points cost ${formatCurrency(allocation.actualPointsCost)}.`
    );
  };

  const pointsBuyDownSummary = (() => {
    const quotedRate = parseFloat(buyInputs.mortgageRate);
    const points = parseFloat(buyInputs.discountPoints);
    const housePrice = parseFloat(buyInputs.housePrice);
    const downPayment = parseFloat(buyInputs.downPaymentAmount);
    if (![quotedRate, points, housePrice, downPayment].every(Number.isFinite) || points <= 0) {
      return null;
    }
    const loanAmount = housePrice - downPayment;
    if (loanAmount < 0) return null;
    const noteRate = noteRateAfterPoints(quotedRate, points);
    if (noteRate < 0) {
      return 'This buy-down drops the rate below 0%. Reduce the points to calculate.';
    }
    const rateText = noteRate.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
    return `Rate after buy-down: ${rateText}%. Points cost ${formatCurrency(points * 0.01 * loanAmount)}, paid at closing and added to the rent side's starting investment.`;
  })();

  const discountPointsValue = parseFloat(buyInputs.discountPoints);
  const pointsAboveTypicalQuote = Number.isFinite(discountPointsValue) && discountPointsValue > TYPICAL_MAX_DISCOUNT_POINTS;

  return (
    <form onSubmit={handleCalculate} className="space-y-6 px-2">
      <Tabs value={calculationType} onValueChange={(value) => setCalculationType(value as CalculationType)}>
        <TabsList className="grid w-full grid-cols-2 mb-4">
          <TabsTrigger value="buy">Buy</TabsTrigger>
          <TabsTrigger value="rent">Rent</TabsTrigger>
        </TabsList>

        <TabsContent value="buy" className="space-y-4">
          {/* Primary Buy Inputs */}
          <InputWrapper label="Purchase Price" helpText="Changing the price refreshes the property tax, insurance, and maintenance estimates.">
            <Input
              type="number"
              name="housePrice"
              value={buyInputs.housePrice}
              onChange={handleBuyInputChange}
              className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
            />
          </InputWrapper>

          <InputWrapper
            label="Total Initial Payment"
            helpText="Cash for the down payment, closing costs, and points. Sets the down payment to 20%, subtracts closing costs, and rounds the rest to the nearest point."
          >
            <div className="flex gap-2">
              <Input
                type="number"
                name="totalInitialPayment"
                value={totalInitialPayment}
                onChange={(event) => setTotalInitialPayment(event.target.value)}
                min="0"
                className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
              />
              <Button type="button" variant="secondary" className="shrink-0" onClick={applyTotalInitialPayment}>
                Apply
              </Button>
            </div>
          </InputWrapper>
          {allocationNote && (
            <p className="text-sm text-muted-foreground">{allocationNote}</p>
          )}

          <InputWrapper label="Down Payment Type">
            <div className="flex rounded-md overflow-hidden">
              <Button
                type="button"
                variant={buyInputs.downPaymentType === 'percent' ? 'default' : 'secondary'}
                onClick={() => setDownPaymentType('percent')}
                className="flex-1 rounded-none"
              >
                Percent
              </Button>
              <Button
                type="button"
                variant={buyInputs.downPaymentType === 'amount' ? 'default' : 'secondary'}
                onClick={() => setDownPaymentType('amount')}
                className="flex-1 rounded-none"
              >
                Amount
              </Button>
            </div>
          </InputWrapper>

          <div className="grid grid-cols-2 gap-4">
            <InputWrapper label="Down Payment %">
              <Input
                type="number"
                name="downPaymentPercent"
                value={buyInputs.downPaymentPercent}
                onChange={setDownPaymentPercent}
                min="0"
                max="100"
                step="0.1"
                className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                disabled={buyInputs.downPaymentType === 'amount'}
              />
            </InputWrapper>
            <InputWrapper label="Down Payment Amount">
              <Input
                type="number"
                name="downPaymentAmount"
                value={buyInputs.downPaymentAmount}
                onChange={setDownPaymentAmount}
                className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                disabled={buyInputs.downPaymentType === 'percent'}
              />
            </InputWrapper>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <InputWrapper
              label="Mortgage Rate (%)"
              helpText="Available rate before any points buy-down"
            >
              <Input
                type="number"
                name="mortgageRate"
                value={buyInputs.mortgageRate}
                onChange={handleBuyInputChange}
                step="0.125"
                className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
              />
            </InputWrapper>
            <InputWrapper label="Mortgage Term (Years)">
              <Input
                type="number"
                name="mortgageYears"
                value={buyInputs.mortgageYears}
                onChange={handleBuyInputChange}
                min="1"
                max="50"
                className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
              />
            </InputWrapper>
          </div>

          <InputWrapper
            label="Discount Points"
            helpText="Each point costs 1% of the loan amount and reduces the rate by 0.25 percentage points. Lenders commonly quote up to 4 points."
            error={pointsAboveTypicalQuote ? "Above 4 points is outside the range most lenders will quote. This value still calculates." : undefined}
          >
            <Input
              type="number"
              name="discountPoints"
              value={buyInputs.discountPoints}
              onChange={handleBuyInputChange}
              min="0"
              step="0.125"
              className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
            />
          </InputWrapper>
          {pointsBuyDownSummary && (
            <p className="text-sm text-muted-foreground">{pointsBuyDownSummary}</p>
          )}

          <InputWrapper label="Zipcode">
            <Input
              type="text"
              name="zipcode"
              value={buyInputs.zipcode}
              onChange={handleBuyInputChange}
              maxLength={5}
              className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
            />
          </InputWrapper>

          {/* Advanced Buy Settings */}
          <Collapsible open={isAdvancedOpen} onOpenChange={setIsAdvancedOpen}>
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="flex w-full justify-between p-4 border rounded-lg"
              >
                <span>Advanced Settings</span>
                {isAdvancedOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-4 mt-4">
              <InputWrapper label="Annual Appreciation Rate (%)" helpText="Expected yearly increase in home value">
                <Input
                  type="number"
                  name="appreciationRate"
                  value={buyInputs.appreciationRate}
                  onChange={handleBuyInputChange}
                  step="0.1"
                  className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                />
              </InputWrapper>

              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Annual Insurance" helpText="Annual homeowners or condo insurance. Editing the price updates this estimate.">
                  <Input
                    type="number"
                    name="annualInsurance"
                    value={buyInputs.annualInsurance}
                    onChange={handleBuyInputChange}
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
                <InputWrapper label="Insurance Increase (%)">
                  <Input
                    type="number"
                    name="insuranceIncreaseRate"
                    value={buyInputs.insuranceIncreaseRate}
                    onChange={handleBuyInputChange}
                    step="0.1"
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Annual Property Tax" helpText="Annual property tax. Editing the price updates this estimate.">
                  <Input
                    type="number"
                    name="propertyTax"
                    value={buyInputs.propertyTax}
                    onChange={handleBuyInputChange}
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
                <InputWrapper label="Tax Increase (%)">
                  <Input
                    type="number"
                    name="propertyTaxIncreaseRate"
                    value={buyInputs.propertyTaxIncreaseRate}
                    onChange={handleBuyInputChange}
                    step="0.1"
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Monthly HOA" helpText="Monthly association dues, if the property has them.">
                  <Input
                    type="number"
                    name="monthlyHOA"
                    value={buyInputs.monthlyHOA}
                    onChange={handleBuyInputChange}
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
                <InputWrapper label="HOA Increase (%)">
                  <Input
                    type="number"
                    name="hoaIncreaseRate"
                    value={buyInputs.hoaIncreaseRate}
                    onChange={handleBuyInputChange}
                    step="0.1"
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Buy Closing Costs (%)">
                  <Input
                    type="number"
                    name="buyClosingCostPercent"
                    value={buyInputs.buyClosingCostPercent}
                    onChange={handleBuyInputChange}
                    step="0.1"
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
                <InputWrapper label="Sell Closing Costs (%)">
                  <Input
                    type="number"
                    name="sellClosingCostPercent"
                    value={buyInputs.sellClosingCostPercent}
                    onChange={handleBuyInputChange}
                    step="0.1"
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Annual Maintenance (%)" helpText="Leave this blank to use the dollar amount. A percent overrides that amount.">
                  <Input
                    type="number"
                    name="maintenancePercent"
                    value={buyInputs.maintenancePercent}
                    onChange={handleBuyInputChange}
                    step="0.1"
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
                <InputWrapper label="Maintenance Amount" helpText="Annual repair allowance, used when the percent field is blank.">
                  <Input
                    type="number"
                    name="maintenanceAmount"
                    value={buyInputs.maintenanceAmount}
                    onChange={handleBuyInputChange}
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <InputWrapper label="Federal Tax Rate (%)">
                  <Input
                    type="number"
                    name="federalTaxRate"
                    value={buyInputs.federalTaxRate}
                    onChange={handleBuyInputChange}
                    step="0.1"
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
                <InputWrapper label="State Tax Rate (%)">
                  <Input
                    type="number"
                    name="stateTaxRate"
                    value={buyInputs.stateTaxRate}
                    onChange={handleBuyInputChange}
                    className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
                  />
                </InputWrapper>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </TabsContent>

        <TabsContent value="rent" className="space-y-4">
        <InputWrapper label="Monthly Rent">
          <Input
            type="number"
            name="monthlyRent"
            value={rentInputs.monthlyRent}
            onChange={handleRentInputChange}
            className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
          />
        </InputWrapper>

        <InputWrapper 
          label="Annual Rent Increase (%)" 
          helpText="Expected yearly increase in rent"
        >
          <Input
            type="number"
            name="rentIncreaseRate"
            value={rentInputs.rentIncreaseRate}
            onChange={handleRentInputChange}
            step="0.1"
            className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
          />
        </InputWrapper>

        <InputWrapper label="Annual Renter's Insurance">
          <Input
            type="number"
            name="rentersInsurance"
            value={rentInputs.rentersInsurance}
            onChange={handleRentInputChange}
            className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
          />
        </InputWrapper>

        <InputWrapper 
          label="Investment Return Rate (%)"
          helpText="Expected annual return on investments (down payment + closing costs)"
        >
          <Input
            type="number"
            name="investmentReturnRate"
            value={rentInputs.investmentReturnRate}
            onChange={handleRentInputChange}
            step="0.1"
            className="bg-background border-2 focus:border-primary hover:bg-accent hover:bg-opacity-50"
          />
        </InputWrapper>
      </TabsContent>

      {/* Submit Button - Outside of tabs content */}
      <Button type="submit" className="w-full my-4">
        Update Analysis
      </Button>
    </Tabs>
  </form>
  );
}

export default CalculatorForm;