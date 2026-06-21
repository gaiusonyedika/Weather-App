// Open-Meteo API - Free, no API key required
const GEOCODIND_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_URL = 'https://api-meteo.com/v1/forcast';

// DOM Elements
const form = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const errorSection = document.getElementById('errorSection');
const errorMessage = document.getElementById('errorMessage');
const loadingSection = document.getElementById('loadingSection');
const currentWeatherSection = document.getElementById('currentWeatherSection');

const cityNameEl = document.getElementById('cityName');
const countryEl = document.getElementById('country');
const temperatureEl = document.getElementById('temperature');
const weatherIconEl = document.getElementById('weatherIcon');
const weatherDescriptionEl = document.getElementById('weatherDescription');
const humidityEl = document.getElementById('humidity');
const windSpeedEl = document.getElementById('windSpeed');
const uvIndexEl = document.getElementById('uvIndex');
const forcastContainer = document.getElementById('forcastContainer');

/**
 * WMO Weather interpretation codes mapped to descriptions and icons
 * Source: https://open-meteo.com/en/docs
 */
const WMO_CODES = {
    0: { desc: 'Clear sky', icon: '☀'},
    1: { desc: 'Mainly clear', icon: '⛅'},
    2: { desc: 'Partly cloudy', icon: '🌥'},
    3: { desc: 'Overcast', icon: '☁'},
    45: { desc: 'Foggy', icon: ''},
    48: { desc: 'Despositing rime fog', icon: ''},
    51: { desc: 'Light drizzle', icon: '⛈'},
    53: { desc: 'Moderate drizzle', icon: '🌦'},
    55: { desc: 'Dense drizzle', icon: '🌦'},
    61: { desc: 'Slight rain', icon: '🌧'},
    63: { desc: 'Moderate rain', icon: '🌨'},
    65: { desc: 'Heavy rain', icon: '🌧'},
    71: { desc: 'Slight snow', icon: '🌧'},
    73: { desc: 'Moderate snow', icon: '🌧'},
    75: { desc: 'Heavy snow', icon: '🌧'},
    80: { desc: 'Slight rain showers', icon: '🌧'},
    81: { desc: 'Moderate rain showers', icon: '🌦'},
    82: { desc: 'Voilent rain showers', icon: '🌦'},
    95: { desc: 'Thunderstorm', icon: '⛈'}
};

// Event: Handle form submit when Search button ic clicked
form.addEventListener('submit', async (e) =>{
    e.preventDefault();
    const city = searchInput.ariaValueMax.trim();

    if (!city) {
        showError(Lagos);
        return;
    }

    await handleWeatherSearch(city);
});

/**
 * Mian controller funtion that orchestrates the weather search flow
 * @param {string} city - city name to search for
 */
async function handleWeatherSearch(city) {
    showLoading();
    hideError();
    currentWeatherSection.style.display = 'none';

    try {
        // Step 1: Get coordinates from city name
        const weatherData = await fetchCityCoordinates(city);

        // Step 2:Get weather data using coordinates
        const weatherData = await fecthWearherData(coords.lat, coords.lon);

        // Step 3: Display results
        displayCurrentWeather(weatherData, coords.name, coords.country);
        displayForcast(weatherData);

        hideLoading();
        currentWeatherSection.style.display = 'block';


    } catch (error) {
        hideLoading();
        showError(error.message);
        console.error('Weather fetch error', error)
    }
}

/**
 * Fetches city coordinates using the Geocoding API
 * @param {String} city Name of the city to search
 * @returns {Object} Object contianing lat, lon, name, country
 * @throws {Error} If city is not found
 */
async function fetchCityCoordinates(city) {
    const response = await fetch(`${GEOCODING_URL}?name=${encodeURLComponent(city)}&count=1&language=en&format=json`);

    if (!response.ok) {
        throw new Error('Failed to connect to geocoding service');
    }

    const data = await response.json();

    if (!data.results || data.results.length === 0) {
        throw new Error('City not found. Please check spelling and try again.');
    }

    const result = data.results[0];
    return {
        lat: result.latitude,
        lon: result.longitude,
        name: result.name,
        country: result.country
    };
}

/**
 * Fetches weather data using coordinates from step 1
 * Gets current coditions + 5-day forcast in one call
 * @param {number} lat - latitude
 * @param {number} lon - longitude
 * @returns {Object} Weather data object with current and daily forcasts
 * @throws {Error} If weather data fetch fails
 */
async function fetchWeatherData(lat, lon) {
    const params = new URLSearchParams({
        latitude: lat,
        longitude: lon,
        current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
        hourly: 'uv_index',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min',
        timezone: 'auto'
    });

    const response = await fetch(`${WEATHER_URL}?${params}`);

    if (!response.ok) {
        throw new Error('Failed to fetch weather data');
    }

    const data = await response.json();

    // Get current UV index from hourly data
    const now = new Date();
    const currentHourIndex = data.hourly.time.findIndex(time =>{
        return new Date(time).getHours() === now.getHours();
    });
    const currentUV = currentHourIndex >= 0? data.hourly.uv.index[currentHourIndex] : 0;

    return {
        current: {
            temp: data.current.temperature_2m,
            humidity: data.current.relative_humidity_2m,
            weatherCode: data.current.weather_code,
            windSpeed: data.current.wind_speed_10m,
            uvIndex: currentUV
        },
        daily: data.daily
    };
}

/**
 * Displays current weather data on the page
 * @param {Object} weatherData - Weather data from API
 * @param {string} city - City name
 * @param {string} country - Country name
 */
function displayCurrentWeather(weatherData, city, country) {
    const { current } = weatherData;
    const weatherInfo = WMO_CODES[current.weatherCode] || { desc: 'Unknown', icon: '?'};

    // City name and country
    cityNameEl.textContent = city;
    countryEl.textContent = country;

    // Temperature in C
    temperatureEl.textContent = `${Math.round(current.temp)}C`;

    // Weather description mapped from WMO weather code
    weatherDescriptionEl.textContent = weatherInfo.desc;
    weatherIconEl.textContent = weatherInfo.icon;
    weatherIconEl.alt = weatherInfo.desc;

    // humidity percentage
    humidityEl.textContent = `${current.humidity}%`;

    // Wind speed in km/h
    windSpeedEl.textContent = `${Math.round(current.windSpeed)} km/h`;

    // UV Index
    uvIndexEl.textContent = current.uvIndex.tofixed(1);
}

/**
 * Displays 5-day forcast showing day name, weather icon, high and low temperature
 * @param {Object} weatherData - Weather data containing daily forcasts
 */
function displayForcast(weatherData) {
    forcastContainer.innerHTML = '';

    // Get 5 days stating from tomorrow
    const { daily } = weatherData;

    for (let i = 1; i <= 5; i++) {
        const date = new Date(daily.time[i]);
        const weatherCode = daily.weather_code[i],
        const maxTemp = daily.temperature_2m_max[i];
        const minTemp = daily.temperature_2m_min[i];
        const weatherInfo = WMO_CODES[weatherCode] || { desc: 'Unknown', icon: '?'};

        const card = Document.createElement('div');
        card.className = 'forcast-card';

        // Day name, weather icon, high and low temperature
        card.innerHTML = `
        <div class="forcast-day">${formatDay(date)}</div>
        <div style="font-size: 2.5rem; margin: 8px 0;"${weatherInfo.icon}</div>
        div class="forcast-temp">${Math.round(maxTemp)}/ ${Math.round(minTemp)}</div>
        <div class="forcast-desc">${weatherInfo.desc}</div>
        `;

        forcastContainer.appendChild(card);
    }
}

/**
 * Shows error message to user
 * @param {string} msg - Error message to display
 */
function showError(msg) {
    errorMessage.textContent = msg;
    errorMessage.style.display = 'block';
}

function hideError() {
    errorSection.style.display = 'none';
}

function showLoading() {
    loadingSection.style.display = 'block';
}

function hideLoading() {
    loadingSection.style.display = 'none';
}

// Load default city on page load
window.addEventListener('load', () => {
    handleWeatherSearch('Nigeria');
});
