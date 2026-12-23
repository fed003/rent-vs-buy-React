export const filterData = (data: any[]) => {
	return data
		.filter((_, index) => (index + 1) % 12 === 0)
		.map((month, index) => ({
			...month,
			year: index + 1,
		}));
};

export const roundToDecimals = (value: number, decimals: number): number => {
	const multiplier = Math.pow(10, decimals);
	return Math.round(value * multiplier) / multiplier;
};

export const roundToDecimalsString = (
	value: number,
	decimals: number
): string => {
	return roundToDecimals(value, decimals).toString();
};

// Types
export interface BuyInputs {
	housePrice: string;
	downPaymentType: "percent" | "amount";
	downPaymentPercent: string;
	downPaymentAmount: string;
	mortgageRate: string;
	discountPoints: string;
	mortgageYears: string;
	zipcode: string;
	appreciationRate: string;
	annualInsurance: string;
	insuranceIncreaseRate: string;
	propertyTax: string;
	propertyTaxIncreaseRate: string;
	monthlyHOA: string;
	hoaIncreaseRate: string;
	buyClosingCostPercent: string;
	sellClosingCostPercent: string;
	maintenancePercent: string;
	maintenanceAmount: string;
	federalTaxRate: string;
	stateTaxRate: string;
}

export interface RentInputs {
	monthlyRent: string;
	rentIncreaseRate: string;
	rentersInsurance: string;
	initialInvestment: string; // Down payment + purchase closing costs + discount points
	investmentReturnRate: string;
}

export interface CalculationInputs {
	buyInputs: BuyInputs;
	rentInputs: RentInputs;
}

interface MonthlyInvestmentData {
	principal: number;
	interestToDate: number;
	investmentValue: number;
	capitalGains: number;
	capitalGainsTax: number;
	netValueAfterTax: number;
}

export interface BuyMonthlyData extends MonthlyInvestmentData {
	month: number;
	houseValue: number;
	remainingPrincipal: number;
	payment: number;
	principalPaid: number;
	interestPaid: number;
	pmi: number;
	insurance: number;
	propertyTax: number;
	hoa: number;
	maintenance: number;
	totalMonthly: number;
	equity: number;
	netValue: number;
	cumulativePayments: number;
	cumulativeMaintenance: number;
	taxDeductions: number;
	taxSavings: number;
	cumulativeTaxSavings: number;
	netValueAfterDeductions: number;
	netValueAfterTaxes: number;
}

export interface RentMonthlyData extends MonthlyInvestmentData {
	month: number;
	rent: number;
	insurance: number;
	totalMonthly: number;
	netValue: number;
	cumulativePayments: number;
}

interface InvestmentState {
	principal: number;
	interestToDate: number;
	investmentValue: number;
}

const CAPITAL_GAINS_TAX_RATE = 0.15;
const HOME_SALE_EXCLUSION = 250_000;
const HOME_SALE_EXCLUSION_MONTH = 24;

const parseFinite = (value: string): number | null => {
	const parsed = Number.parseFloat(value);
	return Number.isFinite(parsed) ? parsed : null;
};

const parseNonNegative = (value: string): number | null => {
	const parsed = parseFinite(value);
	if (parsed === null || parsed < 0) return null;
	return parsed;
};

// Growth rates at or below -100% make the monthly compound base non-positive.
const parseGrowthRate = (value: string): number | null => {
	const parsed = parseFinite(value);
	if (parsed === null || parsed <= -100) return null;
	return parsed;
};

export const parseTermMonths = (mortgageYears: string): number | null => {
	const years = parseFinite(mortgageYears);
	if (years === null) return null;
	const months = Math.round(years * 12);
	if (months < 1) return null;
	return months;
};

// Monthly rate that compounds to the given annual percent over twelve months.
export const monthlyCompoundRate = (annualPercent: number): number => {
	return Math.pow(1 + annualPercent / 100, 1 / 12) - 1;
};

// One discount point costs 1% of the loan and cuts the note rate by 0.25 percentage points.
export const RATE_REDUCTION_PER_POINT = 0.25;

export const pointsCost = (loanAmount: number, points: number): number => {
	return points * 0.01 * loanAmount;
};

export const noteRateAfterPoints = (quotedRatePercent: number, points: number): number => {
	return quotedRatePercent - points * RATE_REDUCTION_PER_POINT;
};

export interface InitialPaymentAllocation {
	downPayment: number;
	closingCosts: number;
	loanAmount: number;
	pointsBudget: number;
	exactPoints: number;
	points: number;
	actualPointsCost: number;
	actualTotal: number;
	shortfall: number;
}

// 20% down, then closing costs, then the remainder as points rounded to the nearest point.
export const allocateInitialPayment = (
	total: number,
	housePrice: number,
	closingCostPercent: number
): InitialPaymentAllocation | null => {
	if (
		!Number.isFinite(total) ||
		total < 0 ||
		!Number.isFinite(housePrice) ||
		housePrice <= 0 ||
		!Number.isFinite(closingCostPercent) ||
		closingCostPercent < 0
	) {
		return null;
	}

	const downPayment = housePrice * 0.2;
	const loanAmount = housePrice - downPayment;
	const closingCosts = (housePrice * closingCostPercent) / 100;
	const pointsBudget = total - downPayment - closingCosts;
	const exactPoints = loanAmount > 0 ? pointsBudget / (loanAmount * 0.01) : 0;
	const points = Math.max(0, Math.round(exactPoints));
	const actualPointsCost = pointsCost(loanAmount, points);

	return {
		downPayment,
		closingCosts,
		loanAmount,
		pointsBudget,
		exactPoints,
		points,
		actualPointsCost,
		actualTotal: downPayment + closingCosts + actualPointsCost,
		shortfall: Math.max(0, downPayment + closingCosts - total),
	};
};

export const initialCashInvestment = (
	downPayment: number,
	housePrice: number,
	closingCostPercent: number,
	points: number
): number => {
	const loanAmount = Math.max(housePrice - downPayment, 0);
	return downPayment + (housePrice * closingCostPercent) / 100 + pointsCost(loanAmount, points);
};

const parsePoints = (value: string | undefined): number | null => {
	if (value === undefined || value.trim() === "") return 0;
	return parseNonNegative(value);
};

const calculateMonthlyMortgage = (
	principal: number,
	annualRate: number,
	numberOfPayments: number
): number => {
	if (principal <= 0) return 0;
	const monthlyRate = annualRate / 100 / 12;
	if (monthlyRate === 0) return principal / numberOfPayments;

	const growth = Math.pow(1 + monthlyRate, numberOfPayments);
	return (principal * (monthlyRate * growth)) / (growth - 1);
};

const calculatePMI = (houseValue: number, loanBalance: number): number => {
	if (houseValue <= 0) return 0;
	const ltv = (loanBalance / houseValue) * 100;
	if (ltv > 80) {
		return (loanBalance * 0.0075) / 12;
	}
	return 0;
};

const calculateTaxSavings = (
	interestPaid: number,
	propertyTax: number,
	federalTaxRate: number,
	stateTaxRate: number
): number => {
	const combinedTaxRate = (federalTaxRate + stateTaxRate) / 100;
	const deductibleAmount = interestPaid + propertyTax;
	return deductibleAmount * combinedTaxRate;
};

// A contribution earns nothing in the month it is added.
const stepInvestment = (
	previous: InvestmentState,
	monthlyReturn: number,
	contribution: number
): InvestmentState => {
	const interestToDate =
		previous.interestToDate + previous.investmentValue * monthlyReturn;
	const principal = previous.principal + contribution;
	return {
		principal,
		interestToDate,
		investmentValue: principal + interestToDate,
	};
};

const emptyInvestment = (): InvestmentState => ({
	principal: 0,
	interestToDate: 0,
	investmentValue: 0,
});

interface ParsedBuy {
	housePrice: number;
	downPayment: number;
	loanAmount: number;
	mortgageRate: number;
	discountPoints: number;
	totalMonths: number;
	appreciationRate: number;
	annualInsurance: number;
	insuranceIncreaseRate: number;
	propertyTax: number;
	propertyTaxIncreaseRate: number;
	monthlyHOA: number;
	hoaIncreaseRate: number;
	buyClosingCostPercent: number;
	sellClosingCostPercent: number;
	maintenancePercent: number | null;
	maintenanceAmount: number | null;
	federalTaxRate: number;
	stateTaxRate: number;
}

const parseBuyInputs = (inputs: BuyInputs): ParsedBuy | null => {
	const housePrice = parseNonNegative(inputs.housePrice);
	const downPayment = parseNonNegative(inputs.downPaymentAmount);
	const quotedRate = parseNonNegative(inputs.mortgageRate);
	const discountPoints = parsePoints(inputs.discountPoints);
	const totalMonths = parseTermMonths(inputs.mortgageYears);
	const appreciationRate = parseGrowthRate(inputs.appreciationRate);
	const annualInsurance = parseNonNegative(inputs.annualInsurance);
	const insuranceIncreaseRate = parseGrowthRate(inputs.insuranceIncreaseRate);
	const propertyTax = parseNonNegative(inputs.propertyTax);
	const propertyTaxIncreaseRate = parseGrowthRate(inputs.propertyTaxIncreaseRate);
	const monthlyHOA = parseNonNegative(inputs.monthlyHOA);
	const hoaIncreaseRate = parseGrowthRate(inputs.hoaIncreaseRate);
	const buyClosingCostPercent = parseNonNegative(inputs.buyClosingCostPercent);
	const sellClosingCostPercent = parseNonNegative(inputs.sellClosingCostPercent);
	const federalTaxRate = parseNonNegative(inputs.federalTaxRate);
	const stateTaxRate = parseNonNegative(inputs.stateTaxRate);

	if (
		housePrice === null ||
		downPayment === null ||
		quotedRate === null ||
		discountPoints === null ||
		totalMonths === null ||
		appreciationRate === null ||
		annualInsurance === null ||
		insuranceIncreaseRate === null ||
		propertyTax === null ||
		propertyTaxIncreaseRate === null ||
		monthlyHOA === null ||
		hoaIncreaseRate === null ||
		buyClosingCostPercent === null ||
		sellClosingCostPercent === null ||
		federalTaxRate === null ||
		stateTaxRate === null ||
		downPayment > housePrice
	) {
		return null;
	}

	let maintenancePercent: number | null = null;
	let maintenanceAmount: number | null = null;
	if (inputs.maintenancePercent) {
		maintenancePercent = parseNonNegative(inputs.maintenancePercent);
		if (maintenancePercent === null) return null;
	} else {
		maintenanceAmount = parseNonNegative(inputs.maintenanceAmount);
		if (maintenanceAmount === null) return null;
	}

	const loanAmount = housePrice - downPayment;
	const noteRate = noteRateAfterPoints(quotedRate, discountPoints);
	if (noteRate < 0) return null;

	return {
		housePrice,
		downPayment,
		loanAmount,
		mortgageRate: noteRate,
		discountPoints,
		totalMonths,
		appreciationRate,
		annualInsurance,
		insuranceIncreaseRate,
		propertyTax,
		propertyTaxIncreaseRate,
		monthlyHOA,
		hoaIncreaseRate,
		buyClosingCostPercent,
		sellClosingCostPercent,
		maintenancePercent,
		maintenanceAmount,
		federalTaxRate,
		stateTaxRate,
	};
};

const initialMaintenance = (parsed: ParsedBuy): number => {
	if (parsed.maintenancePercent !== null) {
		return (parsed.housePrice * parsed.maintenancePercent) / 100 / 12;
	}
	return (parsed.maintenanceAmount ?? 0) / 12;
};

export const generateBuyMonthlyData = (
	inputs: BuyInputs,
	totalMonths = parseTermMonths(inputs.mortgageYears) ?? 0
): BuyMonthlyData[] => {
	const parsed = parseBuyInputs(inputs);
	if (!parsed || totalMonths < 1 || totalMonths !== parsed.totalMonths) return [];

	const monthlyPayment = calculateMonthlyMortgage(
		parsed.loanAmount,
		parsed.mortgageRate,
		totalMonths
	);
	if (!Number.isFinite(monthlyPayment)) return [];

	let currentPrincipal = parsed.loanAmount;
	let cumulativePayments = initialCashInvestment(
		parsed.downPayment,
		parsed.housePrice,
		parsed.buyClosingCostPercent,
		parsed.discountPoints
	);
	let cumulativeMaintenance = 0;
	let cumulativeTaxSavings = 0;
	const monthlyRate = parsed.mortgageRate / 100 / 12;
	const houseMonthlyRate = monthlyCompoundRate(parsed.appreciationRate);
	const monthlyData: BuyMonthlyData[] = [];

	let currentHouseValue = parsed.housePrice;
	let currentInsurance = parsed.annualInsurance / 12;
	let currentPropertyTax = parsed.propertyTax / 12;
	let currentHOA = parsed.monthlyHOA;
	let currentMaintenance = initialMaintenance(parsed);

	for (let month = 0; month < totalMonths; month++) {
		const beginningPrincipal = currentPrincipal;
		const monthlyInterest = beginningPrincipal * monthlyRate;
		let monthlyPrincipal = monthlyPayment - monthlyInterest;
		if (!Number.isFinite(monthlyPrincipal) || monthlyPrincipal < 0) {
			monthlyPrincipal = 0;
		}
		if (monthlyPrincipal > beginningPrincipal) {
			monthlyPrincipal = beginningPrincipal;
		}

		const monthlyPMI = calculatePMI(currentHouseValue, beginningPrincipal);
		currentPrincipal = beginningPrincipal - monthlyPrincipal;
		if (currentPrincipal < 0.005) currentPrincipal = 0;

		currentHouseValue *= 1 + houseMonthlyRate;

		const taxSavings = calculateTaxSavings(
			monthlyInterest,
			currentPropertyTax,
			parsed.federalTaxRate,
			parsed.stateTaxRate
		);
		cumulativeTaxSavings += taxSavings;

		if (month > 0 && month % 12 === 0) {
			currentInsurance *= 1 + parsed.insuranceIncreaseRate / 100;
			currentPropertyTax *= 1 + parsed.propertyTaxIncreaseRate / 100;
			currentHOA *= 1 + parsed.hoaIncreaseRate / 100;

			if (parsed.maintenancePercent !== null) {
				currentMaintenance =
					(currentHouseValue * parsed.maintenancePercent) / 100 / 12;
			} else {
				currentMaintenance *= 1 + parsed.appreciationRate / 100;
			}
		}

		const actualPayment = monthlyInterest + monthlyPrincipal;
		const totalMonthly =
			actualPayment +
			monthlyPMI +
			currentInsurance +
			currentPropertyTax +
			currentHOA +
			currentMaintenance;

		cumulativePayments += totalMonthly;
		cumulativeMaintenance += currentMaintenance;

		const investment = emptyInvestment();
		monthlyData.push({
			month: month + 1,
			houseValue: currentHouseValue,
			remainingPrincipal: currentPrincipal,
			payment: actualPayment,
			principalPaid: monthlyPrincipal,
			interestPaid: monthlyInterest,
			pmi: monthlyPMI,
			insurance: currentInsurance,
			propertyTax: currentPropertyTax,
			hoa: currentHOA,
			maintenance: currentMaintenance,
			totalMonthly: totalMonthly,
			equity: currentHouseValue - currentPrincipal,
			cumulativePayments: cumulativePayments,
			cumulativeMaintenance: cumulativeMaintenance,
			taxDeductions: monthlyInterest + currentPropertyTax,
			taxSavings: taxSavings,
			cumulativeTaxSavings: cumulativeTaxSavings,
			netValue: 0,
			netValueAfterDeductions: 0,
			netValueAfterTaxes: 0,
			...investment,
			capitalGains: 0,
			capitalGainsTax: 0,
			netValueAfterTax: 0,
		});
	}

	return monthlyData;
};

export const generateRentMonthlyData = (
	inputs: RentInputs,
	numberOfMonths: number
): RentMonthlyData[] => {
	const monthlyRent = parseNonNegative(inputs.monthlyRent);
	const rentIncreaseRate = parseGrowthRate(inputs.rentIncreaseRate);
	const rentersInsurance = parseNonNegative(inputs.rentersInsurance);
	if (
		monthlyRent === null ||
		rentIncreaseRate === null ||
		rentersInsurance === null ||
		numberOfMonths < 1
	) {
		return [];
	}

	let currentRent = monthlyRent;
	let currentInsurance = rentersInsurance / 12;
	let cumulativePayments = 0;
	const monthlyData: RentMonthlyData[] = [];

	for (let month = 0; month < numberOfMonths; month++) {
		if (month > 0 && month % 12 === 0) {
			currentRent *= 1 + rentIncreaseRate / 100;
			currentInsurance *= 1 + rentIncreaseRate / 100;
		}

		const totalMonthly = currentRent + currentInsurance;
		cumulativePayments += totalMonthly;
		const investment = emptyInvestment();

		monthlyData.push({
			month: month + 1,
			rent: currentRent,
			insurance: currentInsurance,
			totalMonthly: totalMonthly,
			cumulativePayments: cumulativePayments,
			netValue: 0,
			...investment,
			capitalGains: 0,
			capitalGainsTax: 0,
			netValueAfterTax: 0,
		});
	}

	return monthlyData;
};

const portfolioGain = (state: InvestmentState): number => {
	return Math.max(state.investmentValue - state.principal, 0);
};

export const generateMonthlyData = (
	inputs: CalculationInputs
): {
	buyData: BuyMonthlyData[];
	rentData: RentMonthlyData[];
} | null => {
	const parsedBuy = parseBuyInputs(inputs.buyInputs);
	const investmentReturn = parseGrowthRate(inputs.rentInputs.investmentReturnRate);
	if (!parsedBuy || investmentReturn === null) return null;

	const numberOfMonths = parsedBuy.totalMonths;
	const buyData = generateBuyMonthlyData(inputs.buyInputs, numberOfMonths);
	const rentData = generateRentMonthlyData(inputs.rentInputs, numberOfMonths);
	if (buyData.length !== numberOfMonths || rentData.length !== numberOfMonths) {
		return null;
	}

	const monthlyReturn = monthlyCompoundRate(investmentReturn);
	const initialRentInvestment = initialCashInvestment(
		parsedBuy.downPayment,
		parsedBuy.housePrice,
		parsedBuy.buyClosingCostPercent,
		parsedBuy.discountPoints
	);

	let rentInvestment: InvestmentState = {
		principal: initialRentInvestment,
		interestToDate: 0,
		investmentValue: initialRentInvestment,
	};
	let buyInvestment: InvestmentState = emptyInvestment();

	for (let month = 0; month < numberOfMonths; month++) {
		if (month > 0) {
			const monthlyDiff =
				buyData[month].totalMonthly - rentData[month].totalMonthly;
			rentInvestment = stepInvestment(
				rentInvestment,
				monthlyReturn,
				monthlyDiff > 0 ? monthlyDiff : 0
			);
			buyInvestment = stepInvestment(
				buyInvestment,
				monthlyReturn,
				monthlyDiff < 0 ? -monthlyDiff : 0
			);
		}

		Object.assign(rentData[month], rentInvestment);
		Object.assign(buyData[month], buyInvestment);

		const rentGains = portfolioGain(rentInvestment);
		rentData[month].capitalGains = rentGains;
		rentData[month].capitalGainsTax = rentGains * CAPITAL_GAINS_TAX_RATE;
		rentData[month].netValue =
			rentInvestment.investmentValue - rentData[month].cumulativePayments;
		rentData[month].netValueAfterTax =
			rentData[month].netValue - rentData[month].capitalGainsTax;

		const sellingCosts =
			buyData[month].houseValue * (parsedBuy.sellClosingCostPercent / 100);
		buyData[month].netValue =
			buyData[month].equity -
			sellingCosts -
			buyData[month].cumulativePayments +
			buyInvestment.investmentValue;
		buyData[month].netValueAfterDeductions =
			buyData[month].netValue + buyData[month].cumulativeTaxSavings;

		const houseSaleGains =
			buyData[month].houseValue - parsedBuy.housePrice - sellingCosts;
		const exclusion =
			month + 1 >= HOME_SALE_EXCLUSION_MONTH ? HOME_SALE_EXCLUSION : 0;
		const homeTax =
			Math.max(houseSaleGains - exclusion, 0) * CAPITAL_GAINS_TAX_RATE;
		const buyGains = portfolioGain(buyInvestment);
		buyData[month].capitalGains = houseSaleGains + buyGains;
		buyData[month].capitalGainsTax = homeTax + buyGains * CAPITAL_GAINS_TAX_RATE;
		buyData[month].netValueAfterTax =
			buyData[month].netValue - buyData[month].capitalGainsTax;
		buyData[month].netValueAfterTaxes =
			buyData[month].netValueAfterDeductions - buyData[month].capitalGainsTax;
	}

	const lastBuy = buyData[numberOfMonths - 1];
	const lastRent = rentData[numberOfMonths - 1];
	if (
		!Number.isFinite(lastBuy.netValue) ||
		!Number.isFinite(lastBuy.payment) ||
		!Number.isFinite(lastRent.netValue)
	) {
		return null;
	}

	return { buyData, rentData };
};
