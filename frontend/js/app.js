/* WeatherIQ Main App Controller */
const App = {
  currentCity: '',
  currentWeather: null,
  forecastData: null,

  init() {
    Auth.init();
    CityComparison.init();
    this.bindEvents();
    showState('welcome-state');
  },

  bindEvents() {
    document.getElementById('search-btn').addEventListener('click', () => this.search());
    document.getElementById('city-search').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.search();
    });
    document.getElementById('locate-btn').addEventListener('click', () => this.locateMe());
    document.getElementById('compare-toggle').addEventListener('click', () => this.toggleComparison());
    document.getElementById('favorite-btn').addEventListener('click', () => this.toggleFavorite());
    document.getElementById('error-retry-btn').addEventListener('click', () => this.search());
  },

  locateMe() {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser', 'error');
      return;
    }
    showToast('Locating...', 'info');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.search(null, position.coords.latitude, position.coords.longitude);
      },
      (error) => {
        showToast('Unable to retrieve your location', 'error');
      }
    );
  },

  async search(overrideCity = null, lat = null, lon = null) {
    const input = document.getElementById('city-search');
    const city = overrideCity !== null ? overrideCity : (lat ? null : input.value.trim());
    if (!city && !lat) { showToast('Please enter a city name', 'error'); return; }

    this.currentCity = city;
    showState('loading-state');

    try {
      const [weather, forecast] = await Promise.all([
        WeatherAPI.getCurrentWeather(city, lat, lon),
        WeatherAPI.getForecast(city, lat, lon)
      ]);

      if (lat) {
        this.currentCity = weather.name;
        input.value = weather.name;
      }

      this.currentWeather = weather;
      this.forecastData = forecast;

      this.renderCurrentWeather(weather);
      this.renderForecast(forecast);
      WeatherCharts.renderTemperatureChart(forecast);
      WeatherCharts.renderHumidityChart(forecast);

      const insights = InsightsEngine.generate(weather, forecast);
      InsightsEngine.render(insights);

      showState('dashboard');
      this.updateFavoriteBtn();

      if (Auth.isLoggedIn) {
        this.loadUserData();
      }
    } catch (err) {
      document.getElementById('error-title').textContent = 'Oops!';
      document.getElementById('error-message').textContent = err.message || 'Failed to fetch weather data.';
      showState('error-state');
    }
  },

  renderCurrentWeather(data) {
    document.getElementById('weather-city').textContent = `${data.name}, ${data.sys.country}`;
    document.getElementById('weather-date').textContent = formatDate(data.dt, data.timezone);
    document.getElementById('weather-icon').textContent = getWeatherEmoji(data.weather[0].id);
    document.getElementById('weather-temp').textContent = `${Math.round(data.main.temp)}°C`;
    document.getElementById('weather-desc').textContent = data.weather[0].description;
    document.getElementById('weather-feels').textContent = `Feels like ${Math.round(data.main.feels_like)}°C`;
    document.getElementById('weather-humidity').textContent = `${data.main.humidity}%`;
    document.getElementById('weather-wind').textContent = `${mpsToKmh(data.wind.speed)} km/h`;
    document.getElementById('weather-pressure').textContent = `${data.main.pressure} hPa`;
    document.getElementById('weather-visibility').textContent = `${(data.visibility / 1000).toFixed(1)} km`;
    document.getElementById('weather-sunrise').textContent = formatTime(data.sys.sunrise, data.timezone);
    document.getElementById('weather-sunset').textContent = formatTime(data.sys.sunset, data.timezone);

    const aqiLevels = ['Good', 'Fair', 'Moderate', 'Poor', 'Very Poor'];
    const aqi = data.aqi?.list?.[0]?.main?.aqi;
    document.getElementById('weather-aqi').textContent = aqi ? aqiLevels[aqi - 1] : 'N/A';
    document.getElementById('weather-clouds').textContent = `${data.clouds.all}%`;
  },

  renderForecast(data) {
    const container = document.getElementById('forecast-cards');
    const days = {};
    (data.list || []).forEach(item => {
      const date = item.dt_txt.split(' ')[0];
      if (!days[date]) days[date] = [];
      days[date].push(item);
    });

    container.innerHTML = Object.entries(days).map(([date, items]) => {
      const mid = items[Math.floor(items.length / 2)];
      const allTemps = items.map(i => i.main.temp);
      const maxT = Math.round(Math.max(...allTemps));
      const minT = Math.round(Math.min(...allTemps));
      return `
        <div class="forecast-card">
          <div class="forecast-day">${getDayName(date)}</div>
          <span class="forecast-icon">${getWeatherEmoji(mid.weather[0].id)}</span>
          <div class="forecast-temp">${maxT}°C</div>
          <div class="forecast-temp-min">${minT}°C</div>
          <div class="forecast-desc">${mid.weather[0].description}</div>
        </div>
      `;
    }).join('');
  },

  toggleComparison() {
    const section = document.getElementById('comparison-section');
    const btn = document.getElementById('compare-toggle');
    section.classList.toggle('hidden');
    btn.classList.toggle('active');
  },

  async toggleFavorite() {
    if (!Auth.isLoggedIn) { showToast('Sign in to save favorites', 'info'); return; }
    const btn = document.getElementById('favorite-btn');
    const city = this.currentCity;
    if (!city) return;

    try {
      if (btn.classList.contains('active')) {
        await WeatherAPI.removeFavorite(city.toLowerCase());
        btn.classList.remove('active');
        btn.textContent = '☆';
        showToast(`${city} removed from favorites`, 'info');
      } else {
        await WeatherAPI.addFavorite(city);
        btn.classList.add('active');
        btn.textContent = '★';
        showToast(`${city} added to favorites!`, 'success');
      }
      this.loadUserData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  },

  async updateFavoriteBtn() {
    const btn = document.getElementById('favorite-btn');
    if (!Auth.isLoggedIn) { btn.classList.remove('active'); btn.textContent = '☆'; return; }
    try {
      const data = await WeatherAPI.getFavorites();
      const isFav = data.favorites.some(f => f.city === this.currentCity.toLowerCase());
      btn.classList.toggle('active', isFav);
      btn.textContent = isFav ? '★' : '☆';
    } catch { btn.classList.remove('active'); btn.textContent = '☆'; }
  },

  async loadUserData() {
    if (!Auth.isLoggedIn) return;
    const section = document.getElementById('user-section');
    section.classList.remove('hidden');

    try {
      const [favData, histData] = await Promise.all([
        WeatherAPI.getFavorites(),
        WeatherAPI.getHistory()
      ]);

      // Render favorites
      const favList = document.getElementById('favorites-list');
      if (favData.favorites.length === 0) {
        favList.innerHTML = '<p class="text-muted">No favorites yet. Click ☆ to add!</p>';
      } else {
        favList.innerHTML = favData.favorites.map(f => `
          <span class="city-tag" onclick="document.getElementById('city-search').value='${f.city}';App.search()">
            ⭐ ${f.city}
            <button class="remove-tag" onclick="event.stopPropagation();App.removeFav('${f.city}')">✕</button>
          </span>
        `).join('');
      }

      // Render history
      const histList = document.getElementById('history-list');
      const clearBtn = document.getElementById('clear-history-btn');
      if (histData.history.length === 0) {
        histList.innerHTML = '<p class="text-muted">No searches yet</p>';
        clearBtn.style.display = 'none';
      } else {
        const unique = [...new Set(histData.history.map(h => h.city))].slice(0, 10);
        histList.innerHTML = unique.map(city => `
          <span class="history-tag" onclick="document.getElementById('city-search').value='${city}';App.search()">${city}</span>
        `).join('');
        clearBtn.style.display = '';
        clearBtn.onclick = async () => {
          await WeatherAPI.clearHistory();
          this.loadUserData();
          showToast('History cleared', 'info');
        };
      }
    } catch (err) {
      console.error('Failed to load user data:', err);
    }
  },

  async removeFav(city) {
    try {
      await WeatherAPI.removeFavorite(city);
      showToast(`${city} removed`, 'info');
      this.loadUserData();
      this.updateFavoriteBtn();
    } catch (err) { showToast(err.message, 'error'); }
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
