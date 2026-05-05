/* WeatherIQ City Comparison Module */
const CityComparison = {
  cities: [],
  citiesData: [],

  init() {
    document.getElementById('compare-add-btn').addEventListener('click', () => this.addCity());
    document.getElementById('compare-city-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.addCity();
    });
  },

  async addCity() {
    const input = document.getElementById('compare-city-input');
    const city = input.value.trim();
    if (!city) return;
    if (this.cities.length >= 4) { showToast('Max 4 cities for comparison', 'error'); return; }
    if (this.cities.map(c => c.toLowerCase()).includes(city.toLowerCase())) {
      showToast('City already added', 'error'); return;
    }
    this.cities.push(city);
    input.value = '';
    this.renderTags();
    await this.fetchAndRender();
  },

  removeCity(city) {
    this.cities = this.cities.filter(c => c.toLowerCase() !== city.toLowerCase());
    this.renderTags();
    if (this.cities.length < 2) {
      document.getElementById('comparison-cards').innerHTML = '';
      document.getElementById('comparison-chart-container').style.display = 'none';
      this.citiesData = [];
      return;
    }
    this.fetchAndRender();
  },

  renderTags() {
    const container = document.getElementById('comparison-tags');
    container.innerHTML = this.cities.map(c => `
      <span class="comparison-tag">
        ${c} <button onclick="CityComparison.removeCity('${c.replace(/'/g, "\\'")}')" title="Remove">✕</button>
      </span>
    `).join('');
  },

  async fetchAndRender() {
    if (this.cities.length < 2) return;
    try {
      const data = await WeatherAPI.compareCities(this.cities);
      this.citiesData = data.cities;
      this.renderCards(data.cities);
      WeatherCharts.renderComparisonChart(data.cities);
    } catch (err) {
      showToast('Comparison failed: ' + err.message, 'error');
    }
  },

  renderCards(citiesData) {
    const container = document.getElementById('comparison-cards');

    // Determine best/worst
    let bestIdx = 0, worstIdx = 0;
    citiesData.forEach((c, i) => {
      const score = c.main.temp - Math.abs(c.main.humidity - 50) * 0.3 - c.wind.speed * 2;
      const bestScore = citiesData[bestIdx].main.temp - Math.abs(citiesData[bestIdx].main.humidity - 50) * 0.3 - citiesData[bestIdx].wind.speed * 2;
      const worstScore = citiesData[worstIdx].main.temp - Math.abs(citiesData[worstIdx].main.humidity - 50) * 0.3 - citiesData[worstIdx].wind.speed * 2;
      if (score > bestScore) bestIdx = i;
      if (score < worstScore) worstIdx = i;
    });

    container.innerHTML = citiesData.map((c, i) => `
      <div class="compare-card" style="animation-delay:${i * 0.1}s">
        <h4>${getWeatherEmoji(c.weather[0].id)} ${c.name}, ${c.sys.country}</h4>
        <div class="compare-temp">${Math.round(c.main.temp)}°C</div>
        <div class="compare-details">
          <div class="compare-detail"><span>Feels Like</span><span>${Math.round(c.main.feels_like)}°C</span></div>
          <div class="compare-detail"><span>Humidity</span><span>${c.main.humidity}%</span></div>
          <div class="compare-detail"><span>Wind</span><span>${mpsToKmh(c.wind.speed)} km/h</span></div>
          <div class="compare-detail"><span>Pressure</span><span>${c.main.pressure} hPa</span></div>
          <div class="compare-detail"><span>Condition</span><span>${c.weather[0].description}</span></div>
        </div>
        ${citiesData.length >= 2 && i === bestIdx ? '<span class="compare-badge best">Best Weather</span>' : ''}
        ${citiesData.length >= 2 && i === worstIdx && worstIdx !== bestIdx ? '<span class="compare-badge worst">Least Favorable</span>' : ''}
      </div>
    `).join('');
  }
};
