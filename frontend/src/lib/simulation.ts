/**
 * Pure what-if math. No Supabase, no network, no writes — the simulator only
 * describes a possible future and never mutates the user's money data.
 */
export type SimulationBaseline = {
  monthlyIncome: number;
  variableExpense: number;
  recurringExpense: number;
  monthlyBudget: number;
};

export type SimulationScenario = {
  incomeChangePct: number;
  variableExpenseChangePct: number;
  recurringExpenseChangePct: number;
  savingsRate: number;
  months: number;
};

export type SimulationPreset = {
  id: string;
  label: string;
  description: string;
  scenario: SimulationScenario;
};

export type SimulationSide = {
  income: number;
  variableExpense: number;
  recurringExpense: number;
  totalExpense: number;
  cashFlow: number;
  budgetUsage: number | null;
};

export type SimulationVerdict = {
  label: string;
  tone: "brand" | "warn" | "danger";
  detail: string;
};

export type SimulationResult = {
  baseline: SimulationSide;
  scenario: SimulationSide;
  projection: {
    months: number;
    monthlySavings: number;
    monthlyShortfall: number;
    projectedSavings: number;
    baselineProjectedSavings: number;
    projectedCashFlow: number;
  };
  delta: {
    monthlyCashFlow: number;
    projectedSavings: number;
    yearlyCashFlow: number;
  };
  verdict: SimulationVerdict;
  notes: string[];
};

export const DEFAULT_SIMULATION_SCENARIO: SimulationScenario = {
  incomeChangePct: 0,
  variableExpenseChangePct: 0,
  recurringExpenseChangePct: 0,
  savingsRate: 50,
  months: 12,
};

export const SIMULATION_PRESETS: SimulationPreset[] = [
  {
    id: "current",
    label: "Current path",
    description: "Keep everything as it is today.",
    scenario: DEFAULT_SIMULATION_SCENARIO,
  },
  {
    id: "trim-spend",
    label: "Trim spending",
    description: "Spend 10% less on variable expenses.",
    scenario: {
      incomeChangePct: 0,
      variableExpenseChangePct: -10,
      recurringExpenseChangePct: 0,
      savingsRate: 60,
      months: 12,
    },
  },
  {
    id: "income-lift",
    label: "Income lift",
    description: "Bring in 10% more each month.",
    scenario: {
      incomeChangePct: 10,
      variableExpenseChangePct: 0,
      recurringExpenseChangePct: 0,
      savingsRate: 60,
      months: 12,
    },
  },
  {
    id: "subscription-cleanup",
    label: "Cut commitments",
    description: "Reduce recurring expenses by 20%.",
    scenario: {
      incomeChangePct: 0,
      variableExpenseChangePct: 0,
      recurringExpenseChangePct: -20,
      savingsRate: 65,
      months: 12,
    },
  },
  {
    id: "aggressive",
    label: "Aggressive saver",
    description: "More income, less spending, save most of the surplus.",
    scenario: {
      incomeChangePct: 5,
      variableExpenseChangePct: -15,
      recurringExpenseChangePct: -10,
      savingsRate: 85,
      months: 24,
    },
  },
];

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function safe(value: number) {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function adjusted(value: number, changePct: number) {
  return round2(safe(value) * (1 + changePct / 100));
}

function side(
  income: number,
  variableExpense: number,
  recurringExpense: number,
  monthlyBudget: number,
): SimulationSide {
  const totalExpense = round2(variableExpense + recurringExpense);

  return {
    income: round2(income),
    variableExpense: round2(variableExpense),
    recurringExpense: round2(recurringExpense),
    totalExpense,
    cashFlow: round2(income - totalExpense),
    budgetUsage:
      monthlyBudget > 0 ? round2((totalExpense / monthlyBudget) * 100) : null,
  };
}

function verdictFor(
  scenarioSide: SimulationSide,
  savingsRate: number,
): SimulationVerdict {
  if (scenarioSide.cashFlow < 0) {
    return {
      label: "Spending outruns income",
      tone: "danger",
      detail: "This scenario needs more income or lower expenses to break even.",
    };
  }

  if (scenarioSide.budgetUsage != null && scenarioSide.budgetUsage > 100) {
    return {
      label: "Over budget",
      tone: "danger",
      detail: "Total expenses would pass your monthly budget limit.",
    };
  }

  if (savingsRate >= 70) {
    return {
      label: "Strong savings pace",
      tone: "brand",
      detail: "Most of the surplus is being put aside consistently.",
    };
  }

  if (savingsRate >= 30) {
    return {
      label: "Healthy direction",
      tone: "brand",
      detail: "The scenario leaves a usable surplus every month.",
    };
  }

  return {
    label: "Positive but slow",
    tone: "warn",
    detail: "Cash flow is positive, but little of it is being saved.",
  };
}

export function simulate(input: {
  baseline: SimulationBaseline;
  scenario: SimulationScenario;
}): SimulationResult {
  const { baseline, scenario } = input;
  const income = safe(baseline.monthlyIncome);
  const variableExpense = safe(baseline.variableExpense);
  const recurringExpense = safe(baseline.recurringExpense);
  const monthlyBudget = safe(baseline.monthlyBudget);
  const months = Math.min(Math.max(Math.round(scenario.months || 1), 1), 60);
  const savingsRate = Math.min(
    Math.max(scenario.savingsRate || 0, 0),
    100,
  );

  const baselineSide = side(
    income,
    variableExpense,
    recurringExpense,
    monthlyBudget,
  );
  const scenarioSide = side(
    adjusted(income, scenario.incomeChangePct),
    adjusted(variableExpense, scenario.variableExpenseChangePct),
    adjusted(recurringExpense, scenario.recurringExpenseChangePct),
    monthlyBudget,
  );

  const monthlySavings = round2(
    Math.max(0, scenarioSide.cashFlow) * (savingsRate / 100),
  );
  const baselineMonthlySavings = round2(
    Math.max(0, baselineSide.cashFlow) * (savingsRate / 100),
  );
  const projectedSavings = round2(monthlySavings * months);
  const baselineProjectedSavings = round2(baselineMonthlySavings * months);
  const monthlyShortfall = round2(Math.max(0, -scenarioSide.cashFlow));

  const notes: string[] = [];

  if (
    !scenario.incomeChangePct &&
    !scenario.variableExpenseChangePct &&
    !scenario.recurringExpenseChangePct
  ) {
    notes.push("This is your current path. Move a slider or pick a preset to test a change.");
  }

  if (scenario.incomeChangePct !== 0) {
    const delta = round2(scenarioSide.income - baselineSide.income);
    notes.push(
      `${scenario.incomeChangePct > 0 ? "Adding" : "Reducing"} income by ${Math.abs(
        scenario.incomeChangePct,
      )}% ${delta >= 0 ? "adds" : "removes"} ${Math.abs(delta)} per month.`,
    );
  }

  if (scenario.variableExpenseChangePct !== 0) {
    const delta = round2(
      baselineSide.variableExpense - scenarioSide.variableExpense,
    );
    notes.push(
      `${scenario.variableExpenseChangePct < 0 ? "Cutting" : "Adding"} variable spending by ${Math.abs(
        scenario.variableExpenseChangePct,
      )}% ${delta >= 0 ? "frees" : "costs"} ${Math.abs(delta)} per month.`,
    );
  }

  if (scenario.recurringExpenseChangePct !== 0) {
    const delta = round2(
      baselineSide.recurringExpense - scenarioSide.recurringExpense,
    );
    notes.push(
      `${scenario.recurringExpenseChangePct < 0 ? "Lowering" : "Raising"} recurring commitments by ${Math.abs(
        scenario.recurringExpenseChangePct,
      )}% ${delta >= 0 ? "frees" : "costs"} ${Math.abs(delta)} per month.`,
    );
  }

  if (monthlyShortfall > 0) {
    notes.push(
      `You would need ${monthlyShortfall} more each month to reach break-even.`,
    );
  }

  const extraSavings = round2(projectedSavings - baselineProjectedSavings);
  if (extraSavings > 0) {
    notes.push(
      `Compared with the current path, you would set aside ${extraSavings} more over ${months} month${
        months === 1 ? "" : "s"
      }.`,
    );
  }

  return {
    baseline: baselineSide,
    scenario: scenarioSide,
    projection: {
      months,
      monthlySavings,
      monthlyShortfall,
      projectedSavings,
      baselineProjectedSavings,
      projectedCashFlow: round2(scenarioSide.cashFlow * months),
    },
    delta: {
      monthlyCashFlow: round2(scenarioSide.cashFlow - baselineSide.cashFlow),
      projectedSavings: extraSavings,
      yearlyCashFlow: round2(
        (scenarioSide.cashFlow - baselineSide.cashFlow) * 12,
      ),
    },
    verdict: verdictFor(scenarioSide, savingsRate),
    notes,
  };
}
