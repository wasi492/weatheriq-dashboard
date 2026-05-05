/* WeatherIQ Smart Insights Engine */
const InsightsEngine = {

  generate(currentWeather, forecastData) {
    const insights = [];
    const list = forecastData.list || [];
    const current = currentWeather;

    // Group forecast by day
    const days = {};
    list.forEach(item => {
      const date = item.dt_txt.split(' ')[0];
      if (!days[date]) days[date] = [];
      days[date].push(item);
    });
    const dayKeys = Object.keys(days);
    const dailyAvg = dayKeys.map(k => {
      const items = days[k];
      return {
        date: k,
        temp: items.reduce((s, i) => s + i.main.temp, 0) / items.length,
        humidity: items.reduce((s, i) => s + i.main.humidity, 0) / items.length,
        pressure: items.reduce((s, i) => s + i.main.pressure, 0) / items.length,
        wind: items.reduce((s, i) => s + i.wind.speed, 0) / items.length,
        rain: items.some(i => i.weather[0].main === 'Rain'),
        snow: items.some(i => i.weather[0].main === 'Snow'),
      };
    });

    // 1. Temperature Trend
    if (dailyAvg.length >= 3) {
      const first = dailyAvg[0].temp, last = dailyAvg[dailyAvg.length - 1].temp;
      const diff = last - first;
      if (diff > 3) {
        insights.push({ type: 'warning', icon: '📈', title: 'Temperature Rising',
          text: `Temperature expected to rise by ${Math.round(diff)}°C over the next ${dailyAvg.length} days. Stay hydrated!` });
      } else if (diff < -3) {
        insights.push({ type: 'info', icon: '📉', title: 'Temperature Dropping',
          text: `Temperature expected to drop by ${Math.abs(Math.round(diff))}°C. Consider layering up!` });
      } else {
        insights.push({ type: 'tip', icon: '🌡️', title: 'Stable Temperature',
          text: `Temperature will remain relatively stable around ${Math.round(dailyAvg[0].temp)}°C throughout the forecast period.` });
      }
    }

    // 2. Current humidity
    if (current.main.humidity > 80) {
      insights.push({ type: 'warning', icon: '💧', title: 'High Humidity',
        text: `Current humidity is ${current.main.humidity}%. It may feel muggy and uncomfortable outdoors.` });
    } else if (current.main.humidity < 30) {
      insights.push({ type: 'info', icon: '🏜️', title: 'Low Humidity',
        text: `Humidity is only ${current.main.humidity}%. Consider using a moisturizer and staying hydrated.` });
    }

    // 3. Pressure analysis
    if (dailyAvg.length >= 2) {
      const pDiff = dailyAvg[dailyAvg.length - 1].pressure - dailyAvg[0].pressure;
      if (pDiff < -5) {
        insights.push({ type: 'warning', icon: '🌀', title: 'Dropping Pressure',
          text: 'Barometric pressure is falling, which often indicates incoming storms or rain.' });
      } else if (pDiff > 5) {
        insights.push({ type: 'tip', icon: '☀️', title: 'Rising Pressure',
          text: 'Pressure is rising — expect clearer skies and more stable weather ahead.' });
      }
    }

    // 4. Wind advisory
    const maxWind = Math.max(...list.map(i => i.wind.speed));
    if (maxWind > 10) {
      insights.push({ type: 'warning', icon: '💨', title: 'Strong Winds Expected',
        text: `Wind speeds up to ${mpsToKmh(maxWind)} km/h expected. Secure loose outdoor items!` });
    }

    // 5. Rain forecast
    const rainyDays = dailyAvg.filter(d => d.rain);
    if (rainyDays.length > 0) {
      insights.push({ type: 'info', icon: '🌧️', title: `Rain Expected (${rainyDays.length} day${rainyDays.length > 1 ? 's' : ''})`,
        text: `Rain is forecasted on ${rainyDays.length} of the next ${dailyAvg.length} days. Keep an umbrella handy!` });
    }

    // 6. Snow forecast
    const snowDays = dailyAvg.filter(d => d.snow);
    if (snowDays.length > 0) {
      insights.push({ type: 'danger', icon: '❄️', title: 'Snow Expected',
        text: `Snowfall is expected on ${snowDays.length} day(s). Drive carefully and dress warmly.` });
    }

    // 7. Best day for outdoor activities
    if (dailyAvg.length >= 3) {
      let bestIdx = 0, bestScore = -Infinity;
      dailyAvg.forEach((d, i) => {
        // Score: prefer 20-25°C, low humidity, low wind, no rain
        let score = 0;
        score -= Math.abs(d.temp - 22) * 2;
        score -= (d.humidity > 60 ? (d.humidity - 60) * 0.5 : 0);
        score -= d.wind * 2;
        if (d.rain) score -= 20;
        if (d.snow) score -= 30;
        if (score > bestScore) { bestScore = score; bestIdx = i; }
      });
      const bestDate = new Date(dailyAvg[bestIdx].date);
      insights.push({ type: 'tip', icon: '🌟', title: 'Best Day for Outdoors',
        text: `${getDayName(dailyAvg[bestIdx].date)} looks like the best day for outdoor activities with ~${Math.round(dailyAvg[bestIdx].temp)}°C and moderate conditions.` });
    }

    // 8. Comfort index
    const feelsTemp = current.main.feels_like;
    const actualTemp = current.main.temp;
    if (Math.abs(feelsTemp - actualTemp) > 4) {
      const dir = feelsTemp > actualTemp ? 'warmer' : 'colder';
      insights.push({ type: 'info', icon: '🤔', title: 'Feels Different Than Actual',
        text: `It feels ${Math.round(Math.abs(feelsTemp - actualTemp))}°C ${dir} than the actual temperature due to wind and humidity.` });
    }

    // 9. Temperature volatility
    if (dailyAvg.length >= 3) {
      const temps = dailyAvg.map(d => d.temp);
      const maxT = Math.max(...temps), minT = Math.min(...temps);
      if (maxT - minT > 10) {
        insights.push({ type: 'warning', icon: '🎢', title: 'High Temperature Swing',
          text: `Expect a ${Math.round(maxT - minT)}°C swing between the warmest and coolest days. Plan your wardrobe accordingly!` });
      }
    }

    return insights;
  },

  render(insights) {
    const container = document.getElementById('insights-container');
    if (!container) return;
    container.innerHTML = insights.map((ins, i) => `
      <div class="insight-card type-${ins.type}" style="animation-delay:${i * 0.1}s">
        <span class="insight-icon">${ins.icon}</span>
        <div class="insight-text">
          <h4>${ins.title}</h4>
          <p>${ins.text}</p>
        </div>
      </div>
    `).join('');
  }
};
