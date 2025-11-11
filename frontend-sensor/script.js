const realtimeDiv = document.getElementById("realtime-data");
const tableBody = document.getElementById("history-table");
const ctx = document.getElementById("historyChart").getContext("2d");

let chart;

// Ambil data historis dari backend
async function loadHistory() {
  const res = await fetch("http://localhost:3000/history");
  const data = await res.json();

  // Update tabel
  tableBody.innerHTML = "";
  data.forEach(item => {
    const row = `<tr class="border-b">
      <td class="px-4 py-2">${item.time}</td>
      <td class="px-4 py-2">${item.value}</td>
    </tr>`;
    tableBody.innerHTML += row;
  });

  // Update grafik
  const labels = data.map(d => d.time);
  const values = data.map(d => d.value);
  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Nilai Sensor",
        data: values,
        borderColor: "rgb(59,130,246)",
        fill: false,
        tension: 0.3
      }]
    },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

// Ambil data realtime dari backend
async function loadRealtime() {
  const res = await fetch("http://localhost:3000/realtime");
  const data = await res.json();
  realtimeDiv.textContent = data.value || "Belum ada data";
}

// Update setiap beberapa detik
setInterval(() => {
  loadRealtime();
  loadHistory();
}, 5000);

loadRealtime();
loadHistory();
