package savethewatt.service;

public class BudgetWarning {
    public String status(double cost, double budget) {
        if (cost > budget) return "OVER_BUDGET";
        if (cost >= budget * 0.8) return "NEAR_LIMIT";
        return "WITHIN_BUDGET";
    }
    public double remaining(double cost, double budget) { return budget - cost; }
}
