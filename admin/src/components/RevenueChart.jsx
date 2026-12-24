import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
);

const RevenueChart = ({ data = [] }) => {
  const chartData = {
    labels: data.map((d) => d._id),
    datasets: [
      {
        label: 'Revenue (₹)',
        data: data.map((d) => d.revenue),
        borderColor: '#5b9377',
        backgroundColor: 'rgba(45, 73, 59, 0.28)',
        borderWidth: 2,
        pointBackgroundColor: '#A31C1B',
        pointBorderColor: '#f2f1ec',
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.25,
      },
    ],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: {
        labels: {
          color: '#f2f1ec',
          font: { family: 'JetBrains Mono, monospace', size: 11 },
        },
      },
    },
    scales: {
      x: {
        ticks: { color: '#a6a49d', font: { family: 'JetBrains Mono, monospace', size: 10 } },
        grid: { color: 'rgba(242,241,236,0.06)' },
      },
      y: {
        ticks: { color: '#a6a49d', font: { family: 'JetBrains Mono, monospace', size: 10 } },
        grid: { color: 'rgba(242,241,236,0.06)' },
      },
    },
  };

  return (
    <div className="sym-panel p-5 sm:p-6">
      <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-[#7cc09e] font-bold mb-5">
        Revenue (Last 7 Days)
      </h2>
      <Line data={chartData} options={options} />
    </div>
  );
};

export default RevenueChart;
