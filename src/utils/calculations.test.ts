import test from "node:test";
import assert from "node:assert/strict";
import {
	allocateInitialPayment,
	generateMonthlyData,
	parseTermMonths,
	type BuyInputs,
	type RentInputs,
} from "./calculations.ts";

const closeTo = (actual: number, expected: number, tolerance: number) => {
	assert.ok(
		Math.abs(actual - expected) <= tolerance,
		`${actual} is not within ${tolerance} of ${expected}`
	);
};

const buyDefaults = (overrides: Partial<BuyInputs> = {}): BuyInputs => ({
	housePrice: "650000",
	downPaymentType: "percent",
	downPaymentPercent: "20",
	downPaymentAmount: "130000",
	mortgageRate: "6.5",
	discountPoints: "0",
	mortgageYears: "30",
	zipcode: "92101",
	appreciationRate: "3",
	annualInsurance: "2600",
	insuranceIncreaseRate: "3",
	propertyTax: "7767.5",
	propertyTaxIncreaseRate: "2",
	monthlyHOA: "600",
	hoaIncreaseRate: "3",
	buyClosingCostPercent: "2",
	sellClosingCostPercent: "8",
	maintenancePercent: "1",
	maintenanceAmount: "6500",
	federalTaxRate: "18",
	stateTaxRate: "7",
	...overrides,
});

const rentDefaults = (overrides: Partial<RentInputs> = {}): RentInputs => ({
	monthlyRent: "3250",
	rentIncreaseRate: "5",
	rentersInsurance: "200",
	initialInvestment: "143000",
	investmentReturnRate: "7",
	...overrides,
});

const run = (buy: Partial<BuyInputs> = {}, rent: Partial<RentInputs> = {}) => {
	const results = generateMonthlyData({
		buyInputs: buyDefaults(buy),
		rentInputs: rentDefaults(rent),
	});
	assert.ok(results);
	return results;
};

test("home value compounds to the annual appreciation rate", () => {
	const { buyData } = run();
	const expected = 650000 * Math.pow(1.03, 30);
	closeTo(buyData[359].houseValue, expected, 1);
});

test("a portfolio with no new contributions compounds for twelve monthly steps", () => {
	const { rentData, buyData } = run(
		{ monthlyHOA: "0", annualInsurance: "0", propertyTax: "0", maintenancePercent: "0" },
		{ monthlyRent: "100000", rentersInsurance: "0", rentIncreaseRate: "0" }
	);
	const initial = rentData[0].principal;
	assert.equal(rentData[12].principal, initial);
	assert.ok(buyData[12].principal > 0);
	closeTo(rentData[12].investmentValue, initial * 1.07, 1);
});

test("default mortgage payment and a zero ending balance", () => {
	const { buyData } = run();
	closeTo(buyData[0].payment, 3286.75, 0.01);
	closeTo(buyData[359].remainingPrincipal, 0, 0.01);
	assert.equal(buyData.length, 360);
});

test("a zero interest loan is principal divided by months", () => {
	const { buyData } = run({
		housePrice: "120000",
		downPaymentAmount: "0",
		downPaymentPercent: "0",
		mortgageRate: "0",
		mortgageYears: "1",
		appreciationRate: "0",
		annualInsurance: "0",
		propertyTax: "0",
		monthlyHOA: "0",
		maintenancePercent: "0",
		buyClosingCostPercent: "0",
	});
	assert.equal(buyData.length, 12);
	closeTo(buyData[0].payment, 10000, 0.01);
	closeTo(buyData[11].remainingPrincipal, 0, 0.01);
});

test("fractional terms use one rounded month count", () => {
	const months = parseTermMonths("15.5");
	assert.equal(months, Math.round(15.5 * 12));
	const { buyData, rentData } = run({ mortgageYears: "15.5" });
	assert.equal(buyData.length, months);
	assert.equal(rentData.length, months);
});

test("buy net value includes the surplus account, including after a reversal", () => {
	const { buyData, rentData } = run(
		{
			housePrice: "100000",
			downPaymentAmount: "20000",
			downPaymentPercent: "20",
			mortgageYears: "2",
			appreciationRate: "0",
			annualInsurance: "0",
			propertyTax: "0",
			monthlyHOA: "0",
			maintenancePercent: "0",
			buyClosingCostPercent: "0",
			sellClosingCostPercent: "0",
		},
		{ monthlyRent: "5000", rentIncreaseRate: "-90", rentersInsurance: "0" }
	);

	const before = buyData[11];
	const after = buyData[12];
	assert.ok(before.investmentValue > 0);
	assert.ok(before.totalMonthly < rentData[11].totalMonthly);
	assert.ok(after.totalMonthly > rentData[12].totalMonthly);
	assert.equal(after.principal, before.principal);
	assert.ok(after.investmentValue > before.principal);

	const sellingCosts = 0;
	closeTo(
		after.netValue,
		after.equity - sellingCosts - after.cumulativePayments + after.investmentValue,
		0.01
	);
});

test("home sale tax ignores maintenance, subtracts selling costs, and waits two years", () => {
	const shared = {
		housePrice: "650000",
		downPaymentAmount: "130000",
		appreciationRate: "50",
		annualInsurance: "0",
		propertyTax: "0",
		monthlyHOA: "0",
		maintenanceAmount: "0",
		buyClosingCostPercent: "0",
		federalTaxRate: "0",
		stateTaxRate: "0",
	};
	const quietRent = {
		monthlyRent: "0",
		rentersInsurance: "0",
		rentIncreaseRate: "0",
		investmentReturnRate: "0",
	};

	const noMaintenance = run(
		{ ...shared, maintenancePercent: "0", sellClosingCostPercent: "0" },
		quietRent
	);
	const highMaintenance = run(
		{ ...shared, maintenancePercent: "10", sellClosingCostPercent: "0" },
		quietRent
	);
	const withSellingCosts = run(
		{ ...shared, maintenancePercent: "0", sellClosingCostPercent: "8" },
		quietRent
	);

	const price = 650000;
	const valueAt = (months: number) => price * Math.pow(1.5, months / 12);
	const month12Gain = valueAt(12) - price;
	const month24Value = valueAt(24);
	const month24Gain = month24Value - price;

	closeTo(noMaintenance.buyData[11].capitalGainsTax, month12Gain * 0.15, 1);
	closeTo(
		noMaintenance.buyData[23].capitalGainsTax,
		Math.max(month24Gain - 250000, 0) * 0.15,
		1
	);
	closeTo(
		highMaintenance.buyData[23].capitalGainsTax,
		noMaintenance.buyData[23].capitalGainsTax,
		1
	);

	const selling = month24Value * 0.08;
	closeTo(
		withSellingCosts.buyData[23].capitalGainsTax,
		Math.max(month24Gain - selling - 250000, 0) * 0.15,
		1
	);
	assert.ok(
		withSellingCosts.buyData[23].capitalGainsTax <
			noMaintenance.buyData[23].capitalGainsTax
	);
});

test("portfolio gains are taxed while the home gain is under the exclusion", () => {
	const { buyData } = run(
		{
			appreciationRate: "0",
			sellClosingCostPercent: "0",
			annualInsurance: "0",
			propertyTax: "0",
			monthlyHOA: "0",
			maintenancePercent: "0",
			buyClosingCostPercent: "0",
		},
		{ monthlyRent: "20000", rentersInsurance: "0", rentIncreaseRate: "0" }
	);
	const invested = buyData[23];
	const gains = invested.investmentValue - invested.principal;
	assert.ok(gains > 0);
	assert.ok(invested.houseValue - 650000 < 250000);
	closeTo(invested.capitalGainsTax, gains * 0.15, 1);
});

test("buy final net adds deduction savings and subtracts capital-gains tax", () => {
	const { buyData } = run();
	const row = buyData[359];
	assert.ok(row.cumulativeTaxSavings > 0);
	assert.ok(row.capitalGainsTax > 0);
	closeTo(
		row.netValueAfterTaxes,
		row.netValue + row.cumulativeTaxSavings - row.capitalGainsTax,
		0.01
	);
});

test("one discount point costs 1% of the loan and cuts the rate by 0.25 points", () => {
	const loan = 520000;
	const months = 360;
	const payment = (principal: number, annualPercent: number) => {
		const monthlyRate = annualPercent / 100 / 12;
		const growth = Math.pow(1 + monthlyRate, months);
		return (principal * monthlyRate * growth) / (growth - 1);
	};
	const boughtDown = run({ discountPoints: "1" });
	closeTo(boughtDown.buyData[0].payment, payment(loan, 6.25), 0.01);
	assert.equal(boughtDown.rentData[0].principal, 130000 + 13000 + 5200);
	closeTo(
		boughtDown.buyData[0].cumulativePayments - boughtDown.buyData[0].totalMonthly,
		130000 + 13000 + 5200,
		0.01
	);

	const untouched = run();
	closeTo(untouched.buyData[0].payment, payment(loan, 6.5), 0.01);
	assert.equal(untouched.rentData[0].principal, 143000);

	const savedWithoutPoints = buyDefaults();
	delete (savedWithoutPoints as { discountPoints?: string }).discountPoints;
	const legacy = generateMonthlyData({
		buyInputs: savedWithoutPoints,
		rentInputs: rentDefaults(),
	});
	assert.ok(legacy);
	closeTo(legacy.buyData[0].payment, payment(loan, 6.5), 0.01);

	assert.equal(
		generateMonthlyData({
			buyInputs: buyDefaults({ discountPoints: "30" }),
			rentInputs: rentDefaults(),
		}),
		null
	);
});

test("a total initial payment becomes 20% down and points rounded to the nearest point", () => {
	const exact = allocateInitialPayment(148200, 650000, 2);
	assert.ok(exact);
	closeTo(exact.downPayment, 130000, 0.01);
	closeTo(exact.closingCosts, 13000, 0.01);
	assert.equal(exact.points, 1);
	closeTo(exact.actualPointsCost, 5200, 0.01);
	closeTo(exact.actualTotal, 148200, 0.01);

	const roundedUp = allocateInitialPayment(151320, 650000, 2);
	assert.ok(roundedUp);
	closeTo(roundedUp.exactPoints, 1.6, 0.001);
	assert.equal(roundedUp.points, 2);
	closeTo(roundedUp.actualPointsCost, 10400, 0.01);

	const short = allocateInitialPayment(140000, 650000, 2);
	assert.ok(short);
	assert.equal(short.points, 0);
	closeTo(short.shortfall, 3000, 0.01);

	assert.equal(allocateInitialPayment(100000, 0, 2), null);
});

test("invalid rates and terms produce no series", () => {
	assert.equal(
		generateMonthlyData({
			buyInputs: buyDefaults({ mortgageRate: "0" }),
			rentInputs: rentDefaults(),
		})?.buyData.at(-1)?.remainingPrincipal !== undefined,
		true
	);
	assert.equal(
		generateMonthlyData({
			buyInputs: buyDefaults({ mortgageYears: "0" }),
			rentInputs: rentDefaults(),
		}),
		null
	);
	assert.equal(
		generateMonthlyData({
			buyInputs: buyDefaults({ mortgageRate: "" }),
			rentInputs: rentDefaults(),
		}),
		null
	);
});
