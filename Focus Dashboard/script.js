/**
 * Focus Mode Dashboard - Main JavaScript
 * A productivity dashboard with sketchbook aesthetic
 */

// ========================================
// Data Management & LocalStorage
// ========================================

const STORAGE_KEYS = {
    TASKS: 'focus_dashboard_tasks',
    SESSIONS: 'focus_dashboard_sessions',
    WEEKLY_DATA: 'focus_dashboard_weekly',
    STREAK: 'focus_dashboard_streak',
    LAST_SESSION_DATE: 'focus_dashboard_last_date',
    PRODUCTIVITY: 'focus_dashboard_productivity'
};

// Default productivity profile (radar chart data)
const DEFAULT_PRODUCTIVITY = {
    deepWork: 65,
    taskCompletion: 70,
    consistency: 60,
    focusTime: 75,
    discipline: 55,
    breakControl: 50
};

// Default weekly data
const DEFAULT_WEEKLY = [0, 0, 0, 0, 0, 0, 0];

/**
 * Load data from localStorage
 */
function loadData(key, defaultValue) {
    const stored = localStorage.getItem(key);
    if (stored) {
        try {
            return JSON.parse(stored);
        } catch (e) {
            return defaultValue;
        }
    }
    return defaultValue;
}

/**
 * Save data to localStorage
 */
function saveData(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

// ========================================
// Timer State
// ========================================

const timerState = {
    minutes: 25,
    seconds: 0,
    totalSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    isRunning: false,
    isPaused: false,
    intervalId: null,
    sessionsToday: 0
};

// ========================================
// DOM Elements
// ========================================

const elements = {
    // Timer
    timerDisplay: document.getElementById('timerDisplay'),
    timerProgress: document.getElementById('timerProgress'),
    startBtn: document.getElementById('startBtn'),
    pauseBtn: document.getElementById('pauseBtn'),
    resetBtn: document.getElementById('resetBtn'),
    sessionCount: document.getElementById('sessionCount'),
    
    // Stats
    focusSessions: document.getElementById('focusSessions'),
    focusTimeToday: document.getElementById('focusTimeToday'),
    tasksCompleted: document.getElementById('tasksCompleted'),
    productivityScore: document.getElementById('productivityScore'),
    weeklyStreak: document.getElementById('weeklyStreak'),
    breakTime: document.getElementById('breakTime'),
    
    // Score & Streak
    mainScore: document.getElementById('mainScore'),
    streakCount: document.getElementById('streakCount'),
    
    // Tasks
    taskInput: document.getElementById('taskInput'),
    addTaskBtn: document.getElementById('addTaskBtn'),
    taskList: document.getElementById('taskList'),
    
    // Sound
    soundBtn: document.getElementById('soundBtn'),
    soundIcon: document.getElementById('soundIcon'),
    soundLabel: document.getElementById('soundLabel'),
    soundSelect: document.getElementById('soundSelect'),
    rainSound: document.getElementById('rainSound'),
    lofiSound: document.getElementById('lofiSound'),
    
    // History
    historyLog: document.getElementById('historyLog'),
    
    // Header
    currentYear: document.getElementById('currentYear')
};

// Charts
let radarChart = null;
let weeklyChart = null;

// ========================================
// Initialization
// ========================================

function init() {
    // Set current year
    elements.currentYear.textContent = new Date().getFullYear();
    
    // Load saved data
    timerState.sessionsToday = loadData(STORAGE_KEYS.SESSIONS, 0);
    
    // Update UI
    updateSessionCount();
    updateStats();
    loadTasks();
    loadHistory();
    initStreak();
    
    // Initialize charts
    initRadarChart();
    initWeeklyChart();
    
    // Event listeners
    setupEventListeners();
}

// ========================================
// Timer Functions
// ========================================

/**
 * Format time as MM:SS
 */
function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Update timer display
 */
function updateTimerDisplay() {
    elements.timerDisplay.textContent = formatTime(timerState.remainingSeconds);
    
    // Update progress ring
    const progress = timerState.remainingSeconds / timerState.totalSeconds;
    const circumference = 2 * Math.PI * 90; // radius = 90
    const offset = circumference * (1 - progress);
    elements.timerProgress.style.strokeDashoffset = offset;
}

/**
 * Start the timer
 */
function startTimer() {
    if (timerState.isRunning && !timerState.isPaused) return;
    
    timerState.isRunning = true;
    timerState.isPaused = false;
    
    timerState.intervalId = setInterval(() => {
        if (timerState.remainingSeconds > 0) {
            timerState.remainingSeconds--;
            updateTimerDisplay();
        } else {
            // Timer completed
            completeSession();
        }
    }, 1000);
}

/**
 * Pause the timer
 */
function pauseTimer() {
    if (!timerState.isRunning) return;
    
    clearInterval(timerState.intervalId);
    timerState.isPaused = true;
}

/**
 * Reset the timer
 */
function resetTimer() {
    clearInterval(timerState.intervalId);
    timerState.isRunning = false;
    timerState.isPaused = false;
    timerState.remainingSeconds = timerState.totalSeconds;
    updateTimerDisplay();
}

/**
 * Complete a focus session
 */
function completeSession() {
    clearInterval(timerState.intervalId);
    timerState.isRunning = false;
    timerState.isPaused = false;
    
    // Increment session count
    timerState.sessionsToday++;
    saveData(STORAGE_KEYS.SESSIONS, timerState.sessionsToday);
    
    // Update weekly data (today's index)
    const weeklyData = loadData(STORAGE_KEYS.WEEKLY_DATA, DEFAULT_WEEKLY);
    const todayIndex = new Date().getUTCDay();
    weeklyData[todayIndex] += timerState.totalSeconds / 60;
    saveData(STORAGE_KEYS.WEEKLY_DATA, weeklyData);
    
    // Update streak
    updateStreak();
    
    // Add to history
    addHistoryEntry(timerState.totalSeconds / 60);
    
    // Reset timer
    timerState.remainingSeconds = timerState.totalSeconds;
    updateTimerDisplay();
    updateSessionCount();
    updateStats();
    updateWeeklyChart();
    
    // Play notification sound
    playNotificationSound();
}

// ========================================
// Stats Functions
// ========================================

/**
 * Update session count display
 */
function updateSessionCount() {
    elements.sessionCount.textContent = timerState.sessionsToday;
}

/**
 * Calculate productivity score
 * Score = (Completed Tasks × 10) + (Focus Sessions × 15)
 */
function calculateProductivityScore() {
    const tasks = loadData(STORAGE_KEYS.TASKS, []);
    const completedTasks = tasks.filter(t => t.completed).length;
    const sessions = timerState.sessionsToday;
    
    return (completedTasks * 10) + (sessions * 15);
}

/**
 * Update all stats displays
 */
function updateStats() {
    const tasks = loadData(STORAGE_KEYS.TASKS, []);
    const completedTasks = tasks.filter(t => t.completed).length;
    const weeklyData = loadData(STORAGE_KEYS.WEEKLY_DATA, DEFAULT_WEEKLY);
    const todayIndex = new Date().getUTCDay();
    const todayMinutes = Math.round(weeklyData[todayIndex] || 0);
    
    const score = calculateProductivityScore();
    const streak = getStreak();
    
    elements.focusSessions.textContent = timerState.sessionsToday;
    elements.focusTimeToday.textContent = todayMinutes;
    elements.tasksCompleted.textContent = completedTasks;
    elements.productivityScore.textContent = score;
    elements.weeklyStreak.textContent = streak;
    elements.breakTime.textContent = Math.round(timerState.sessionsToday * 5); // 5 min break per session
    
    // Update main score display
    elements.mainScore.textContent = score;
    elements.streakCount.textContent = streak;
}

// ========================================
// Streak Functions
// ========================================

/**
 * Initialize streak tracking
 */
function initStreak() {
    const lastDate = loadData(STORAGE_KEYS.LAST_SESSION_DATE, null);
    const today = new Date().toDateString();
    
    if (lastDate && lastDate !== today) {
        const last = new Date(lastDate);
        const now = new Date(today);
        const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
        
        // If more than 1 day has passed, reset streak
        if (diffDays > 1) {
            saveData(STORAGE_KEYS.STREAK, 0);
        }
    }
}

/**
 * Get current streak
 */
function getStreak() {
    return loadData(STORAGE_KEYS.STREAK, 0);
}

/**
 * Update streak when session completes
 */
function updateStreak() {
    const lastDate = loadData(STORAGE_KEYS.LAST_SESSION_DATE, null);
    const today = new Date().toDateString();
    
    if (lastDate === today) {
        // Already counted today, no change
        return;
    }
    
    let streak = getStreak();
    
    if (lastDate) {
        const last = new Date(lastDate);
        const now = new Date(today);
        const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
        
        if (diffDays === 1) {
            // Consecutive day
            streak++;
        } else if (diffDays > 1) {
            // Streak broken, start fresh
            streak = 1;
        }
    } else {
        // First session ever
        streak = 1;
    }
    
    saveData(STORAGE_KEYS.STREAK, streak);
    saveData(STORAGE_KEYS.LAST_SESSION_DATE, today);
}

// ========================================
// Task Manager Functions
// ========================================

/**
 * Load tasks from localStorage and render
 */
function loadTasks() {
    const tasks = loadData(STORAGE_KEYS.TASKS, []);
    renderTasks(tasks);
}

/**
 * Render task list
 */
function renderTasks(tasks) {
    elements.taskList.innerHTML = '';
    
    if (tasks.length === 0) {
        elements.taskList.innerHTML = '<p class="history-empty">No tasks yet. Add one above!</p>';
        return;
    }
    
    tasks.forEach((task, index) => {
        const li = document.createElement('li');
        li.className = `task-item ${task.completed ? 'completed' : ''}`;
        
        li.innerHTML = `
            <input type="checkbox" class="task-checkbox" data-index="${index}" ${task.completed ? 'checked' : ''}>
            <span class="task-text">${escapeHtml(task.text)}</span>
            <button class="task-delete" data-index="${index}">&times;</button>
        `;
        
        elements.taskList.appendChild(li);
    });
    
    // Add event listeners to checkboxes and delete buttons
    document.querySelectorAll('.task-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', handleTaskToggle);
    });
    
    document.querySelectorAll('.task-delete').forEach(btn => {
        btn.addEventListener('click', handleTaskDelete);
    });
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Add a new task
 */
function addTask() {
    const text = elements.taskInput.value.trim();
    if (!text) return;
    
    const tasks = loadData(STORAGE_KEYS.TASKS, []);
    tasks.push({ text, completed: false });
    saveData(STORAGE_KEYS.TASKS, tasks);
    
    elements.taskInput.value = '';
    renderTasks(tasks);
    updateStats();
}

/**
 * Handle task checkbox toggle
 */
function handleTaskToggle(e) {
    const index = parseInt(e.target.dataset.index);
    const tasks = loadData(STORAGE_KEYS.TASKS, []);
    
    if (tasks[index]) {
        tasks[index].completed = e.target.checked;
        saveData(STORAGE_KEYS.TASKS, tasks);
        renderTasks(tasks);
        updateStats();
    }
}

/**
 * Handle task deletion
 */
function handleTaskDelete(e) {
    const index = parseInt(e.target.dataset.index);
    let tasks = loadData(STORAGE_KEYS.TASKS, []);
    
    tasks.splice(index, 1);
    saveData(STORAGE_KEYS.TASKS, tasks);
    renderTasks(tasks);
    updateStats();
}

// ========================================
// Chart Functions
// ========================================

/**
 * Initialize radar chart
 */
function initRadarChart() {
    const ctx = document.getElementById('radarChart').getContext('2d');
    const productivity = loadData(STORAGE_KEYS.PRODUCTIVITY, DEFAULT_PRODUCTIVITY);
    
    radarChart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: ['Deep Work', 'Task Completion', 'Consistency', 'Focus Time', 'Discipline', 'Break Control'],
            datasets: [{
                label: 'Productivity Profile',
                data: [
                    productivity.deepWork,
                    productivity.taskCompletion,
                    productivity.consistency,
                    productivity.focusTime,
                    productivity.discipline,
                    productivity.breakControl
                ],
                backgroundColor: 'rgba(26, 26, 26, 0.1)',
                borderColor: 'rgba(26, 26, 26, 0.8)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(26, 26, 26, 1)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(26, 26, 26, 1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        stepSize: 20,
                        font: {
                            family: 'Courier Prime'
                        }
                    },
                    pointLabels: {
                        font: {
                            family: 'Caveat',
                            size: 14
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

/**
 * Initialize weekly bar chart
 */
function initWeeklyChart() {
    const ctx = document.getElementById('weeklyChart').getContext('2d');
    const weeklyData = loadData(STORAGE_KEYS.WEEKLY_DATA, DEFAULT_WEEKLY);
    
    weeklyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            datasets: [{
                label: 'Focus Minutes',
                data: weeklyData,
                backgroundColor: 'rgba(26, 26, 26, 0.7)',
                borderColor: 'rgba(26, 26, 26, 1)',
                borderWidth: 2,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: 'Minutes',
                        font: {
                            family: 'Courier Prime',
                            size: 12
                        }
                    },
                    ticks: {
                        font: {
                            family: 'Courier Prime'
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                x: {
                    ticks: {
                        font: {
                            family: 'Courier Prime'
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

/**
 * Update weekly chart
 */
function updateWeeklyChart() {
    const weeklyData = loadData(STORAGE_KEYS.WEEKLY_DATA, DEFAULT_WEEKLY);
    weeklyChart.data.datasets[0].data = weeklyData;
    weeklyChart.update();
}

// ========================================
// Sound Functions
// ========================================

let isPlaying = false;

/**
 * Toggle ambient sound
 */
function toggleSound() {
    const selectedSound = elements.soundSelect.value;
    const sound = selectedSound === 'rain' ? elements.rainSound : elements.lofiSound;
    
    if (isPlaying) {
        sound.pause();
        elements.soundIcon.textContent = '▶';
        elements.soundLabel.textContent = `Play ${selectedSound === 'rain' ? 'Rain' : 'Lo-Fi'}`;
        isPlaying = false;
    } else {
        // Stop other sound if playing
        elements.rainSound.pause();
        elements.lofiSound.pause();
        
        sound.play().catch(e => console.log('Audio play failed:', e));
        elements.soundIcon.textContent = '⏸';
        elements.soundLabel.textContent = `Playing ${selectedSound === 'rain' ? 'Rain' : 'Lo-Fi'}`;
        isPlaying = true;
    }
}

/**
 * Handle sound selection change
 */
function handleSoundChange() {
    if (isPlaying) {
        // Stop current and start new
        elements.rainSound.pause();
        elements.lofiSound.pause();
        toggleSound();
    }
}

/**
 * Play notification sound when timer completes
 */
function playNotificationSound() {
    // Create a simple beep using Web Audio API
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.5);
}

// ========================================
// History Functions
// ========================================

/**
 * Add entry to session history
 */
function addHistoryEntry(minutes) {
    let history = loadData('focus_dashboard_history', []);
    
    const now = new Date();
    const entry = {
        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: now.toLocaleDateString(),
        duration: Math.round(minutes)
    };
    
    history.unshift(entry); // Add to beginning
    
    // Keep only last 20 entries
    if (history.length > 20) {
        history = history.slice(0, 20);
    }
    
    saveData('focus_dashboard_history', history);
    renderHistory(history);
}

/**
 * Load and display history
 */
function loadHistory() {
    const history = loadData('focus_dashboard_history', []);
    renderHistory(history);
}

/**
 * Render history entries
 */
function renderHistory(history) {
    if (history.length === 0) {
        elements.historyLog.innerHTML = '<p class="history-empty">No sessions yet. Start focusing!</p>';
        return;
    }
    
    elements.historyLog.innerHTML = history.map(entry => `
        <div class="history-entry">
            <span class="history-time">${entry.date} ${entry.time}</span>
            <span class="history-duration">${entry.duration} min</span>
        </div>
    `).join('');
}

// ========================================
// Event Listeners Setup
// ========================================

function setupEventListeners() {
    // Timer controls
    elements.startBtn.addEventListener('click', startTimer);
    elements.pauseBtn.addEventListener('click', pauseTimer);
    elements.resetBtn.addEventListener('click', resetTimer);
    
    // Task controls
    elements.addTaskBtn.addEventListener('click', addTask);
    elements.taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });
    
    // Sound controls
    elements.soundBtn.addEventListener('click', toggleSound);
    elements.soundSelect.addEventListener('change', handleSoundChange);
}

// ========================================
// Start Application
// ========================================

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);
