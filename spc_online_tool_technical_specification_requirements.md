# Statistical Process Control (SPC) Online Tool — Technical Specification & Reference Guide

## 1. Overview & Purpose
Statistical Process Control (SPC) is a method of quality control that employs statistical methods to monitor, control, and improve a manufacturing or business process. Developed by Dr. Walter Shewhart and popularized by Dr. W. Edwards Deming, SPC distinguishes between:
*   **Common Cause Variation:** Inherent, random, predictable variation within a stable process.
*   **Special Cause Variation:** Assignable, unpredictable variation caused by specific external factors (e.g., tool wear, material batch change, operator error, voltage spike).

This document serves as the complete functional and mathematical blueprint for building an online SPC web application—modeled to support continuous variable measurements (such as the resistance characteristic referenced in `SPC_496P_12.6ohm (1).xlsx`) as well as attribute data.

---

## 2. Core Data Model & Input Requirements

To replicate and modernize an Excel-based SPC sheet into an online tool, the application should capture:

### 2.1 Part & Process Metadata
*   **Part Number / Name:** e.g., `496P`
*   **Characteristic / Parameter:** e.g., `Electrical Resistance`
*   **Unit of Measure (UoM):** e.g., `Ohms ($\Omega$)`
*   **Nominal / Target Value ($T$):** e.g., $12.6\,\Omega$
*   **Upper Specification Limit ($USL$):** e.g., $T + \text{Tolerance}$
*   **Lower Specification Limit ($LSL$):** e.g., $T - \text{Tolerance}$
*   **Gauge / Instrument ID:** Linked to calibration status (Gage R&R).
*   **Subgroup Size ($n$):** Number of consecutive parts measured per sample (typically $n = 2$ to $10$ for $\bar{X}\text{-}R$ charts).
*   **Number of Subgroups ($k$ or $m$):** Recommended minimum of $20\text{--}25$ subgroups to establish baseline control limits.

### 2.2 Observation Data Structure
Each subgroup record $i$ (where $i = 1, 2, \dots, k$) contains:
*   Timestamp / Date & Shift
*   Operator / Machine ID / Lot Number
*   Individual Readings: $x_{i1}, x_{i2}, \dots, x_{in}$
*   Notes / Assignable Cause & Corrective Action (when an out-of-control signal occurs)

---

## 3. Control Chart Selection Matrix

The online tool should automatically recommend or allow users to select the appropriate chart based on data type and subgroup size ($n$):

| Data Type | Subgroup Size ($n$) | Chart Pair | Typical Use Case |
| :--- | :--- | :--- | :--- |
| **Variable** (Continuous) | $n = 1$ | **I-MR** (Individuals & Moving Range) | Batch processes, destructive testing, slow production |
| **Variable** (Continuous) | $2 \le n \le 10$ | **$\bar{X}\text{-}R$** (Mean & Range) | Standard manufacturing (e.g., resistance, length, torque) |
| **Variable** (Continuous) | $n > 10$ | **$\bar{X}\text{-}S$** (Mean & Standard Deviation) | Automated high-volume gauging |
| **Attribute** (Defective units) | Variable or Fixed | **$p$-chart** (Proportion Defective) | Pass/fail ratio per lot |
| **Attribute** (Defective units) | Fixed | **$np$-chart** (Count of Defectives) | Count of rejected units per constant lot size |
| **Attribute** (Defects count) | Fixed | **$c$-chart** (Count of Defects) | Scratches/solder defects per fixed unit |
| **Attribute** (Defects count) | Variable | **$u$-chart** (Defects per Unit) | Defects per variable area/length |

---

## 4. Mathematical Formulas for Variable Control Charts

### 4.1 $\bar{X}\text{-}R$ Chart (Most Common for Excel SPC Templates)
For each subgroup $i$ with $n$ readings:
*   **Subgroup Mean:**
    $$\bar{X}_i = \frac{1}{n} \sum_{j=1}^{n} x_{ij}$$
*   **Subgroup Range:**
    $$R_i = \max(x_{i1}, \dots, x_{in}) - \min(x_{i1}, \dots, x_{in})$$
*   **Grand Mean (Center Line of $\bar{X}$ chart):**
    $$\bar{\bar{X}} = \frac{1}{k} \sum_{i=1}^{k} \bar{X}_i$$
*   **Average Range (Center Line of $R$ chart):**
    $$\bar{R} = \frac{1}{k} \sum_{i=1}^{k} R_i$$
*   **Control Limits for $\bar{X}$ Chart:**
    $$UCL_{\bar{X}} = \bar{\bar{X}} + A_2 \bar{R}$$
    $$LCL_{\bar{X}} = \bar{\bar{X}} - A_2 \bar{R}$$
*   **Control Limits for $R$ Chart:**
    $$UCL_R = D_4 \bar{R}$$
    $$LCL_R = D_3 \bar{R}$$
    *(Note: For $n \le 6$, $D_3 = 0$, so $LCL_R = 0$.)*

### 4.2 $\bar{X}\text{-}S$ Chart ($n > 10$)
*   **Subgroup Standard Deviation:**
    $$s_i = \sqrt{\frac{\sum_{j=1}^{n} (x_{ij} - \bar{X}_i)^2}{n - 1}}$$
*   **Average Standard Deviation:**
    $$\bar{s} = \frac{1}{k} \sum_{i=1}^{k} s_i$$
*   **Control Limits for $\bar{X}$ Chart:**
    $$UCL_{\bar{X}} = \bar{\bar{X}} + A_3 \bar{s}, \quad LCL_{\bar{X}} = \bar{\bar{X}} - A_3 \bar{s}$$
*   **Control Limits for $S$ Chart:**
    $$UCL_S = B_4 \bar{s}, \quad LCL_S = B_3 \bar{s}$$

### 4.3 I-MR Chart ($n = 1$)
*   **Moving Range ($i \ge 2$):**
    $$MR_i = |x_i - x_{i-1}|$$
*   **Average Moving Range:**
    $$\overline{MR} = \frac{1}{k - 1} \sum_{i=2}^{k} MR_i$$
*   **Control Limits for Individuals ($I$) Chart:**
    $$UCL_I = \bar{X} + 2.66 \cdot \overline{MR}, \quad LCL_I = \bar{X} - 2.66 \cdot \overline{MR}$$
*   **Control Limits for $MR$ Chart:**
    $$UCL_{MR} = 3.267 \cdot \overline{MR}, \quad LCL_{MR} = 0$$

---

## 5. Standard SPC Control Chart Constants Table

Embed this lookup table in the backend/frontend calculation engine (source: ASTM STP-15D / AIAG SPC Manual):

| $n$ | $A_2$ | $A_3$ | $B_3$ | $B_4$ | $D_3$ | $D_4$ | $d_2$ | $c_4$ |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **2** | 1.880 | 2.659 | 0 | 3.267 | 0 | 3.267 | 1.128 | 0.7979 |
| **3** | 1.023 | 1.954 | 0 | 2.568 | 0 | 2.574 | 1.693 | 0.8862 |
| **4** | 0.729 | 1.628 | 0 | 2.266 | 0 | 2.282 | 2.059 | 0.9213 |
| **5** | 0.577 | 1.427 | 0 | 2.089 | 0 | 2.114 | 2.326 | 0.9400 |
| **6** | 0.483 | 1.287 | 0.030 | 1.970 | 0 | 2.004 | 2.534 | 0.9515 |
| **7** | 0.419 | 1.182 | 0.118 | 1.882 | 0.076 | 1.924 | 2.704 | 0.9594 |
| **8** | 0.373 | 1.099 | 0.185 | 1.815 | 0.136 | 1.864 | 2.847 | 0.9650 |
| **9** | 0.337 | 1.032 | 0.239 | 1.761 | 0.184 | 1.816 | 2.970 | 0.9693 |
| **10** | 0.308 | 0.975 | 0.284 | 1.716 | 0.223 | 1.777 | 3.078 | 0.9727 |

---

## 6. Process Capability & Performance Indices

Always verify that the process is **in statistical control** before interpreting capability indices.

### 6.1 Standard Deviation Estimators
*   **Within-Subgroup (Short-Term) Sigma ($\hat{\sigma}_{\text{within}}$):**
    *   From $R$-chart: $\hat{\sigma}_{\text{within}} = \frac{\bar{R}}{d_2}$
    *   From $S$-chart: $\hat{\sigma}_{\text{within}} = \frac{\bar{s}}{c_4}$
    *   From $MR$-chart: $\hat{\sigma}_{\text{within}} = \frac{\overline{MR}}{1.128}$
*   **Overall (Long-Term) Standard Deviation ($\hat{\sigma}_{\text{overall}}$):**
    $$\hat{\sigma}_{\text{overall}} = \sqrt{\frac{\sum_{i=1}^{N} (x_i - \bar{\bar{X}})^2}{N - 1}}$$
    where $N = k \times n$ is the total number of individual observations.

### 6.2 Potential & Actual Capability ($C_p$, $C_{pk}$)
Measures **within-subgroup** capability (what the process *could* achieve if centered and without between-subgroup drift):
$$C_p = \frac{USL - LSL}{6 \hat{\sigma}_{\text{within}}}$$
$$C_{pu} = \frac{USL - \bar{\bar{X}}}{3 \hat{\sigma}_{\text{within}}}, \quad C_{pl} = \frac{\bar{\bar{X}} - LSL}{3 \hat{\sigma}_{\text{within}}}$$
$$C_{pk} = \min(C_{pu}, C_{pl})$$

### 6.3 Overall Performance ($P_p$, $P_{pk}$)
Measures **overall** performance (what the customer actually receives over time):
$$P_p = \frac{USL - LSL}{6 \hat{\sigma}_{\text{overall}}}$$
$$P_{pk} = \min\left(\frac{USL - \bar{\bar{X}}}{3 \hat{\sigma}_{\text{overall}}}, \frac{\bar{\bar{X}} - LSL}{3 \hat{\sigma}_{\text{overall}}}\right)$$

### 6.4 Industry Interpretation Benchmarks
*   **$C_{pk} / P_{pk} < 1.00$:** Incapable — producing defects outside specification limits.
*   **$1.00 \le C_{pk} < 1.33$:** Marginally capable — requires tight monitoring.
*   **$C_{pk} \ge 1.33$:** Capable — standard minimum for ongoing production.
*   **$C_{pk} \ge 1.67$:** Highly capable — typical target for critical/special characteristics (e.g., IATF 16949 / automotive).

---

## 7. Automated Out-of-Control Rules (Nelson & Western Electric Rules)

Your online tool should run an automated rule engine after each data point is entered, highlighting offending points in red/amber on the chart. Divide the chart into Zones using $\sigma_{\bar{X}} = \frac{UCL_{\bar{X}} - \bar{\bar{X}}}{3}$:
*   **Zone C:** Within $\pm 1\sigma$ of the center line ($\bar{\bar{X}}$)
*   **Zone B:** Between $1\sigma$ and $2\sigma$ from the center line
*   **Zone A:** Between $2\sigma$ and $3\sigma$ from the center line

| Rule # | Name / Pattern | Condition | Interpretation |
| :---: | :--- | :--- | :--- |
| **1** | **Beyond Limits** | 1 point $> 3\sigma$ from center line | Major sudden shift or outlier |
| **2** | **Shift / Run** | 9 points in a row on the same side of the center line | Sustained mean shift |
| **3** | **Trend** | 6 points in a row steadily increasing or decreasing | Tool wear, drift, or fatigue |
| **4** | **Alternating** | 14 points in a row alternating up and down | Over-adjustment (tampering) or 2 alternating streams |
| **5** | **Zone A Warning** | 2 out of 3 consecutive points $> 2\sigma$ (same side) | Early indicator of process shift |
| **6** | **Zone B Warning** | 4 out of 5 consecutive points $> 1\sigma$ (same side) | Moderate sustained shift |
| **7** | **Stratification** | 15 points in a row within $\pm 1\sigma$ (Zone C) | Limits too wide, or mixed subgroups |
| **8** | **Mixture** | 8 points in a row $> 1\sigma$ on either side (none in Zone C) | Two distinct populations/machines mixed |

---

## 8. Key Features for the Online SPC Tool

To deliver a production-ready replacement for static Excel sheets, include:
1.  **Interactive Data Grid & Excel Import/Export:** Allow `.xlsx` / `.csv` upload mapping directly to subgroup rows, plus instant Excel/PDF report export.
2.  **Real-Time Dual Charts:** Synchronized $\bar{X}$ and $R$ (or $S$ / $I\text{-}MR$) charts with hover tooltips showing subgroup values, timestamp, operator, and triggered rule warnings.
3.  **Frozen vs. Dynamic Control Limits:** Essential best practice—allow users to **lock/freeze baseline control limits** once 20–25 stable subgroups are collected so new shifts aren't hidden by recalculation.
4.  **Histogram & Normality Overlay:** Plot all individual readings ($x_{ij}$) against $LSL$, $T$, and $USL$ with a fitted normal distribution bell curve and $C_p/C_{pk}/P_p/P_{pk}$ summary cards.
5.  **Alerting & Reaction Plan Logging:** Mandatory comment modal when a point triggers a Nelson rule, storing root cause, corrective action, and user ID for audit trails.
6.  **Role-Based Access Control:** Separate permissions for Operators (data entry & comments), Quality Engineers (chart setup, locking limits, excluding special-cause points), and Managers (read-only dashboards).