import { useEffect, useMemo, useState } from "react";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

import { Line } from "react-chartjs-2";
import { analyzeReport } from "./api";
import "./HealthTrends.css";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

function HealthTrends({ reports }) {
  const [trendData, setTrendData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedParameter, setSelectedParameter] = useState("");

  // LOAD REPORT ANALYSIS
  useEffect(() => {
    let cancelled = false;

    const loadTrendData = async () => {
      if (!reports || reports.length === 0) {
        setTrendData([]);
        setSelectedParameter("");
        return;
      }

      setLoading(true);
      setError("");

      try {
        const results = await Promise.allSettled(
          reports.map(async (report) => {
            const data = await analyzeReport(report.report_id);

            console.log(
              "Analysis for report:",
              report.report_id,
              data
            );

            return {
              reportId: report.report_id,
              reportName: report.report_name,
              reportType: report.report_type || "General",
              uploadDate: report.upload_date,

              analysis: Array.isArray(data.analysis)
                ? data.analysis
                : Array.isArray(data.analysis?.analysis)
                ? data.analysis.analysis
                : [],
            };
          })
        );

        if (cancelled) return;

        const successfulResults = results
          .filter((result) => result.status === "fulfilled")
          .map((result) => result.value);

        if (successfulResults.length === 0) {
          setError("Unable to retrieve report analysis.");
          setTrendData([]);
          return;
        }

        setTrendData(successfulResults);

      } catch (err) {
        console.error("Health trend error:", err);

        if (!cancelled) {
          setError("Unable to load health trends.");
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadTrendData();

    return () => {
      cancelled = true;
    };

  }, [reports]);

  // GET AVAILABLE MEDICAL PARAMETERS
  const parameters = useMemo(() => {
    const parameterMap = new Map();

    trendData.forEach((report) => {
      report.analysis.forEach((item) => {
        const category = item.category || report.reportType;
        const key = `${category}::${item.parameter}`;

        parameterMap.set(key, {
          key,
          category,
          parameter: item.parameter,
        });
      });
    });

    return Array.from(parameterMap.values());

  }, [trendData]);

  // AUTOMATICALLY SELECT FIRST PARAMETER
  useEffect(() => {
    if (
      parameters.length > 0 &&
      !parameters.some(
        (item) => item.key === selectedParameter
      )
    ) {
      setSelectedParameter(parameters[0].key);
    }

    if (parameters.length === 0) {
      setSelectedParameter("");
    }

  }, [parameters, selectedParameter]);

  // PREPARE CHART DATA
  const chartPoints = useMemo(() => {
    if (!selectedParameter) return [];

    const [category, parameter] = selectedParameter.split("::");

    return trendData
      .flatMap((report) => {
        const item = report.analysis.find(
          (entry) =>
            entry.parameter === parameter &&
            (entry.category || report.reportType) === category
        );

        if (!item) return [];

        const match = String(item.value).match(
          /-?\d+(?:\.\d+)?/
        );

        if (!match) return [];

        return [
          {
            reportId: report.reportId,
            reportName: report.reportName,
            date: report.uploadDate,
            value: Number(match[0]),
            unit: String(item.value).replace(match[0], "").trim(),
            status: item.status,
          },
        ];
      })
      .sort(
        (a, b) =>
          new Date(a.date || 0) - new Date(b.date || 0)
      );

  }, [trendData, selectedParameter]);

  // CHART DATA
  const chartData = {
    labels: chartPoints.map((point) => {
      return point.date
        ? new Date(point.date).toLocaleDateString()
        : point.reportName;
    }),

    datasets: [
      {
        label:
          parameters.find(
            (item) => item.key === selectedParameter
          )?.parameter || "Medical Parameter",

        data: chartPoints.map((point) => point.value),

        borderWidth: 3,
        tension: 0.3,
        pointRadius: 6,
        pointHoverRadius: 9,
        fill: false,
      },
    ],
  };

  // CHART OPTIONS
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,

    plugins: {
      legend: {
        display: true,
        position: "top",
      },

      title: {
        display: true,
        text: "Medical Parameter Trend",
      },

      tooltip: {
        callbacks: {
          afterLabel: (context) => {
            const point = chartPoints[context.dataIndex];

            return [
              `Report: ${point.reportName}`,
              `Status: ${point.status}`,
            ];
          },
        },
      },
    },

    scales: {
      y: {
        beginAtZero: false,
        title: {
          display: true,
          text: "Measured Value",
        },
      },

      x: {
        title: {
          display: true,
          text: "Report Date",
        },
      },
    },
  };

  // DISPLAY DASHBOARD
  return (
    <section className="health-trends">

      <div className="trend-heading">
        <h2>📈 Health Trend Dashboard</h2>

        <p>
          Track changes in your medical report parameters over time.
        </p>
      </div>

      {loading && (
        <p className="trend-message">
          Loading medical report analysis...
        </p>
      )}

      {error && (
        <p className="trend-error">
          {error}
        </p>
      )}

      {!loading && !error && trendData.length === 0 && (
        <p className="trend-message">
          Upload medical reports to view your health trends.
        </p>
      )}

      {!loading && parameters.length > 0 && (
        <>

          <div className="trend-selector">

            <label>
              Select Medical Parameter
            </label>

            <select
              value={selectedParameter}
              onChange={(event) =>
                setSelectedParameter(event.target.value)
              }
            >

              {parameters.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.category} - {item.parameter}
                </option>
              ))}

            </select>

          </div>

          <div className="trend-chart">

            {chartPoints.length > 0 ? (
              <Line
                data={chartData}
                options={chartOptions}
              />
            ) : (
              <p>
                No numerical values available for this parameter.
              </p>
            )}

          </div>

          <div className="trend-summary">

            <h3>📋 Trend Summary</h3>

            <p>
              Parameter:{" "}
              <strong>
                {
                  parameters.find(
                    (item) => item.key === selectedParameter
                  )?.parameter
                }
              </strong>
            </p>

            <p>
              Available Records:{" "}
              <strong>{chartPoints.length}</strong>
            </p>

            {chartPoints.length >= 2 && (
              <p>
                First Recorded Value:{" "}
                <strong>
                  {chartPoints[0].value} {chartPoints[0].unit}
                </strong>

                <br />

                Latest Recorded Value:{" "}
                <strong>
                  {chartPoints[chartPoints.length - 1].value}{" "}
                  {chartPoints[chartPoints.length - 1].unit}
                </strong>
              </p>
            )}

          </div>

        </>
      )}

      <p className="trend-note">
        Note: These graphs display extracted report values for
        demonstration and tracking purposes. They do not provide
        a diagnosis or independently determine health status.
      </p>

    </section>
  );
}

export default HealthTrends;