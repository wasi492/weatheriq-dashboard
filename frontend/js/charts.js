/* WeatherIQ Charts Module - Chart.js rendering */
const WeatherCharts = {
  tempChart: null,
  humidityChart: null,
  comparisonChart: null,

  chartDefaults() {
    return {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { labels: { color: '#9e9e9e', font: { family: 'Inter', size: 12 }, padding: 16 } },
        tooltip: {
          backgroundColor: 'rgba(19,23,64,0.95)', titleColor: '#e8eaf6',
          bodyColor: '#9e9e9e', borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1,
          cornerRadius: 8, padding: 12,
          titleFont: { family: 'Inter', weight: '600' },
          bodyFont: { family: 'Inter' },
        }
      },
      scales: {
        x: { ticks: { color: '#616161', font: { family: 'Inter', size: 11 } }, grid: { color: 'rgba(255,255,255,0.04)' } },
        y: { ticks: { color: '#616161', font: { family: 'Inter', size: 11 } }, grid: { color: 'rgba(255,255,255,0.06)' } }
      }
    };
  },

  processForecastForCharts(forecastData) {
    const list = forecastData.list || [];
    const labels = [];
    const temps = [], tempsMin = [], tempsMax = [], humidity = [], pressure = [];

    // Group by day and pick midday reading
    const days = {};
    list.forEach(item => {
      const date = item.dt_txt.split(' ')[0];
      if (!days[date]) days[date] = [];
      days[date].push(item);
    });

    Object.entries(days).forEach(([date, items]) => {
      const mid = items[Math.floor(items.length / 2)];
      const allTemps = items.map(i => i.main.temp);
      labels.push(getDayName(date));
      temps.push(Math.round(mid.main.temp));
      tempsMin.push(Math.round(Math.min(...allTemps)));
      tempsMax.push(Math.round(Math.max(...allTemps)));
      humidity.push(Math.round(mid.main.humidity));
      pressure.push(mid.main.pressure);
    });

    return { labels, temps, tempsMin, tempsMax, humidity, pressure };
  },

  renderTemperatureChart(forecastData) {
    const ctx = document.getElementById('temp-chart');
    if (!ctx) return;
    if (this.tempChart) this.tempChart.destroy();

    const d = this.processForecastForCharts(forecastData);
    const defaults = this.chartDefaults();

    this.tempChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: d.labels,
        datasets: [
          {
            label: 'Temperature (°C)', data: d.temps,
            borderColor: '#4facfe', backgroundColor: 'rgba(79,172,254,0.1)',
            fill: true, tension: 0.4, borderWidth: 3,
            pointBackgroundColor: '#4facfe', pointBorderColor: '#fff',
            pointRadius: 5, pointHoverRadius: 8,
          },
          {
            label: 'Max', data: d.tempsMax,
            borderColor: 'rgba(255,82,82,0.6)', borderDash: [5, 5],
            fill: false, tension: 0.4, borderWidth: 1.5, pointRadius: 3,
          },
          {
            label: 'Min', data: d.tempsMin,
            borderColor: 'rgba(0,242,254,0.6)', borderDash: [5, 5],
            fill: false, tension: 0.4, borderWidth: 1.5, pointRadius: 3,
          }
        ]
      },
      options: {
        ...defaults,
        scales: {
          ...defaults.scales,
          y: { ...defaults.scales.y, title: { display: true, text: '°C', color: '#616161' } }
        }
      }
    });
  },

  renderHumidityChart(forecastData) {
    const ctx = document.getElementById('humidity-chart');
    if (!ctx) return;
    if (this.humidityChart) this.humidityChart.destroy();

    const d = this.processForecastForCharts(forecastData);
    const defaults = this.chartDefaults();

    this.humidityChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: d.labels,
        datasets: [
          {
            label: 'Humidity (%)', data: d.humidity,
            backgroundColor: 'rgba(124,92,252,0.5)', borderColor: '#7c5cfc',
            borderWidth: 1, borderRadius: 6, barPercentage: 0.6,
          },
          {
            label: 'Pressure (hPa)', data: d.pressure,
            type: 'line', borderColor: '#00e676', backgroundColor: 'transparent',
            borderWidth: 2, tension: 0.4, pointRadius: 4,
            pointBackgroundColor: '#00e676', yAxisID: 'y1',
          }
        ]
      },
      options: {
        ...defaults,
        scales: {
          ...defaults.scales,
          y: { ...defaults.scales.y, title: { display: true, text: '%', color: '#616161' }, min: 0, max: 100 },
          y1: {
            position: 'right', grid: { drawOnChartArea: false },
            ticks: { color: '#616161', font: { family: 'Inter', size: 11 } },
            title: { display: true, text: 'hPa', color: '#616161' }
          }
        }
      }
    });
  },

  renderComparisonChart(citiesData) {
    const container = document.getElementById('comparison-chart-container');
    const ctx = document.getElementById('comparison-chart');
    if (!ctx || !citiesData.length) { container.style.display = 'none'; return; }

    container.style.display = '';
    if (this.comparisonChart) this.comparisonChart.destroy();

    const labels = citiesData.map(c => c.name);
    const defaults = this.chartDefaults();
    const colors = ['#4facfe', '#7c5cfc', '#00e676', '#ffc107'];

    this.comparisonChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'Temp (°C)', data: citiesData.map(c => Math.round(c.main.temp)), backgroundColor: colors.map(c => c + '99'), borderColor: colors, borderWidth: 1, borderRadius: 6 },
          { label: 'Humidity (%)', data: citiesData.map(c => c.main.humidity), backgroundColor: 'rgba(124,92,252,0.4)', borderColor: '#7c5cfc', borderWidth: 1, borderRadius: 6 },
          { label: 'Wind (km/h)', data: citiesData.map(c => mpsToKmh(c.wind.speed)), backgroundColor: 'rgba(0,230,118,0.4)', borderColor: '#00e676', borderWidth: 1, borderRadius: 6 },
        ]
      },
      options: { ...defaults, plugins: { ...defaults.plugins } }
    });
  }
};
