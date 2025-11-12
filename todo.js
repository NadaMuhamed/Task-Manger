#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const TODO_FILE = path.join(__dirname, 'tasks.json');
const BACKUP_DIR = path.join(__dirname, 'backups');

// Initialize tasks array
let tasks = [];

function loadTasks() {
    try {
        if (fs.existsSync(TODO_FILE)) {
            const data = fs.readFileSync(TODO_FILE, 'utf8');
            tasks = JSON.parse(data);
            return tasks;
        }
    } catch (e) {
        console.log("❌ Error loading tasks:", e.message);
    }
    return [];
}

function saveTasks(tasksToSave = tasks) {
    try {
        // Create backup before saving
        createBackup();
        
        fs.writeFileSync(TODO_FILE, JSON.stringify(tasksToSave, null, 2));
        console.log("✅ Tasks saved successfully!");
    } catch (e) {
        console.log("❌ Error saving tasks:", e.message);
    }
}

function createBackup() {
    try {
        if (!fs.existsSync(BACKUP_DIR)) {
            fs.mkdirSync(BACKUP_DIR, { recursive: true });
        }
        
        if (fs.existsSync(TODO_FILE)) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupFile = path.join(BACKUP_DIR, `tasks-backup-${timestamp}.json`);
            fs.copyFileSync(TODO_FILE, backupFile);
        }
    } catch (e) {
        console.log("⚠️  Backup failed:", e.message);
    }
}

function validateTaskData(taskData) {
    const required = ['clientName', 'taskName', 'startDate', 'endDate'];
    const missing = required.filter(field => !taskData[field]);
    
    if (missing.length > 0) {
        throw new Error(`Missing required fields: ${missing.join(', ')}`);
    }
    
    // Validate dates
    const startDate = new Date(taskData.startDate);
    const endDate = new Date(taskData.endDate);
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        throw new Error('Invalid date format. Use YYYY-MM-DD');
    }
    
    if (startDate > endDate) {
        throw new Error('Start date cannot be after end date');
    }
    
    // Validate income
    if (taskData.taskIncome && isNaN(parseFloat(taskData.taskIncome))) {
        throw new Error('Task income must be a valid number');
    }
    
    return true;
}

function addTask(clientName, clientContact, taskName, description, startDate, endDate, taskIncome) {
    try {
        const taskData = {
            clientName,
            clientContact,
            taskName, 
            description,
            startDate,
            endDate,
            taskIncome: parseFloat(taskIncome) || 0
        };
        
        validateTaskData(taskData);
        
        const newTask = {
            id: Date.now(),
            ...taskData,
            status: 'pending',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        tasks.push(newTask);
        saveTasks(tasks);
        console.log(`✅ New task added: "${taskName}" for client ${clientName}`);
    } catch (error) {
        console.log(`❌ Error adding task: ${error.message}`);
    }
}

function removeTask(index) {
    if (index >= 0 && index < tasks.length) {
        const removed = tasks.splice(index, 1)[0];
        saveTasks(tasks);
        console.log(`🗑️ Removed task: "${removed.taskName}"`);
    } else {
        console.log("❌ Invalid task number");
    }
}

function editTask(index, field, newValue) {
    if (index >= 0 && index < tasks.length) {
        const task = tasks[index];
        const editableFields = ['clientName', 'clientContact', 'taskName', 'description', 'startDate', 'endDate', 'taskIncome', 'status'];
        
        if (!editableFields.includes(field)) {
            console.log("❌ Invalid field. Available fields:", editableFields.join(', '));
            return;
        }
        
        try {
            // Validate the update
            const tempTask = { ...task, [field]: field === 'taskIncome' ? parseFloat(newValue) : newValue };
            if (['startDate', 'endDate', 'taskIncome'].includes(field)) {
                validateTaskData(tempTask);
            }
            
            const oldValue = task[field];
            task[field] = field === 'taskIncome' ? parseFloat(newValue) : newValue;
            task.updatedAt = new Date().toISOString();
            
            saveTasks(tasks);
            console.log(`✏️ Updated ${field}: "${oldValue}" → "${newValue}"`);
        } catch (error) {
            console.log(`❌ Error updating task: ${error.message}`);
        }
    } else {
        console.log("❌ Invalid task number");
    }
}

function updateTaskStatus(index, newStatus) {
    if (index >= 0 && index < tasks.length) {
        const validStatuses = ['pending', 'in-progress', 'completed'];
        if (validStatuses.includes(newStatus)) {
            tasks[index].status = newStatus;
            tasks[index].updatedAt = new Date().toISOString();
            saveTasks(tasks);
            console.log(`📊 Status updated: "${tasks[index].taskName}" → ${newStatus}`);
        } else {
            console.log("❌ Invalid status. Use: pending, in-progress, or completed");
        }
    } else {
        console.log("❌ Invalid task number");
    }
}

function listTasks(filter = 'all') {
    let filteredTasks = tasks;
    
    switch (filter) {
        case 'completed':
            filteredTasks = tasks.filter(task => task.status === 'completed');
            break;
        case 'pending':
            filteredTasks = tasks.filter(task => task.status === 'pending');
            break;
        case 'progress':
            filteredTasks = tasks.filter(task => task.status === 'in-progress');
            break;
        case 'all':
        default:
            filteredTasks = tasks;
    }

    if (filteredTasks.length === 0) {
        console.log(`No ${filter} tasks found.`);
        return;
    }

    const filterTitles = {
        'all': 'COMPLETE TASK LIST',
        'completed': 'COMPLETED TASKS',
        'pending': 'PENDING TASKS', 
        'progress': 'IN-PROGRESS TASKS'
    };

    console.log(`\n📊 ${filterTitles[filter]}\n`);
    console.log('='.repeat(100));
    
    filteredTasks.forEach((task, index) => {
        const statusIcon = {
            'pending': '⭕ PENDING',
            'in-progress': '🔄 IN PROGRESS',
            'completed': '✅ COMPLETED'
        }[task.status] || '⭕ UNKNOWN';
        
        console.log(`\nTASK #${tasks.indexOf(task) + 1}: ${task.taskName}`);
        console.log('─'.repeat(100));
        console.log(`STATUS:        ${statusIcon}`);
        console.log(`CLIENT:        ${task.clientName}`);
        console.log(`CONTACT:       ${task.clientContact}`);
        console.log(`DESCRIPTION:   ${task.description}`);
        console.log(`TIMELINE:      ${task.startDate} to ${task.endDate}`);
        console.log(`INCOME:        $${task.taskIncome}`);
        console.log(`CREATED:       ${new Date(task.createdAt).toLocaleString()}`);
        if (task.updatedAt !== task.createdAt) {
            console.log(`UPDATED:       ${new Date(task.updatedAt).toLocaleString()}`);
        }
        console.log('─'.repeat(100));
    });
    
    // Summary at the end
    if (filter === 'all') {
        showSummary();
    }
}

function searchTasks(query) {
    const results = tasks.filter(task => 
        task.taskName.toLowerCase().includes(query.toLowerCase()) ||
        task.clientName.toLowerCase().includes(query.toLowerCase()) ||
        task.description.toLowerCase().includes(query.toLowerCase()) ||
        task.clientContact.toLowerCase().includes(query.toLowerCase())
    );
    
    if (results.length === 0) {
        console.log(`\n🔍 No tasks found matching "${query}"`);
        return;
    }
    
    console.log(`\n🔍 Found ${results.length} tasks matching "${query}":\n`);
    console.log('='.repeat(80));
    
    results.forEach((task, index) => {
        const statusIcon = {
            'pending': '⭕',
            'in-progress': '🔄', 
            'completed': '✅'
        }[task.status] || '⭕';
        
        console.log(`${index + 1}. ${statusIcon} ${task.taskName} | Client: ${task.clientName} | Status: ${task.status} | Income: $${task.taskIncome}`);
    });
    console.log('='.repeat(80));
}

function getUpcomingTasks(days = 7) {
    const today = new Date();
    const futureDate = new Date();
    futureDate.setDate(today.getDate() + days);
    
    const upcoming = tasks.filter(task => {
        const endDate = new Date(task.endDate);
        return endDate <= futureDate && 
               endDate >= today && 
               task.status !== 'completed';
    });
    
    if (upcoming.length === 0) {
        console.log(`\n✅ No tasks due in the next ${days} days.`);
        return;
    }
    
    console.log(`\n⚠️ Tasks due in the next ${days} days:\n`);
    console.log('='.repeat(60));
    
    upcoming.forEach((task, index) => {
        const daysUntilDue = Math.ceil((new Date(task.endDate) - today) / (1000 * 60 * 60 * 24));
        console.log(`${index + 1}. ${task.taskName} | Due: ${task.endDate} (in ${daysUntilDue} days) | Client: ${task.clientName}`);
    });
    console.log('='.repeat(60));
}

function showTaskDetails(index) {
    if (index >= 0 && index < tasks.length) {
        const task = tasks[index];
        const statusIcon = {
            'pending': '⭕ PENDING',
            'in-progress': '🔄 IN PROGRESS', 
            'completed': '✅ COMPLETED'
        }[task.status] || '⭕ UNKNOWN';
        
        console.log('\n📋 TASK DETAILS');
        console.log('='.repeat(50));
        console.log(`Task Name:     ${task.taskName}`);
        console.log(`Client:        ${task.clientName}`);
        console.log(`Contact:       ${task.clientContact}`);
        console.log(`Description:   ${task.description}`);
        console.log(`Start Date:    ${task.startDate}`);
        console.log(`End Date:      ${task.endDate}`);
        console.log(`Income:        $${task.taskIncome}`);
        console.log(`Status:        ${statusIcon}`);
        console.log(`Created:       ${new Date(task.createdAt).toLocaleString()}`);
        if (task.updatedAt !== task.createdAt) {
            console.log(`Last Updated:  ${new Date(task.updatedAt).toLocaleString()}`);
        }
        console.log('='.repeat(50));
    } else {
        console.log("❌ Invalid task number");
    }
}

function showSummary() {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    const inProgressTasks = tasks.filter(task => task.status === 'in-progress').length;
    const pendingTasks = tasks.filter(task => task.status === 'pending').length;
    
    const totalIncome = tasks.reduce((sum, task) => sum + task.taskIncome, 0);
    const completedIncome = tasks
        .filter(task => task.status === 'completed')
        .reduce((sum, task) => sum + task.taskIncome, 0);
    
    console.log('\n📈 SUMMARY:');
    console.log('─'.repeat(30));
    console.log(`Total Tasks:    ${totalTasks}`);
    console.log(`Completed:      ${completedTasks}`);
    console.log(`In Progress:    ${inProgressTasks}`);
    console.log(`Pending:        ${pendingTasks}`);
    console.log('\n💰 INCOME SUMMARY:');
    console.log('─'.repeat(30));
    console.log(`Total Potential: $${totalIncome}`);
    console.log(`Earned:          $${completedIncome}`);
    console.log(`Pending:         $${totalIncome - completedIncome}`);
    console.log('─'.repeat(30));
}

function calculateTotalIncome() {
    showSummary();
}

function exportToCSV() {
    if (tasks.length === 0) {
        console.log("❌ No tasks to export");
        return;
    }
    
    const csvFile = path.join(__dirname, 'tasks_export.csv');
    const headers = ['Task Name', 'Client', 'Contact', 'Description', 'Start Date', 'End Date', 'Income', 'Status', 'Created At'];
    
    const csvContent = [
        headers.join(','),
        ...tasks.map(task => [
            `"${task.taskName}"`,
            `"${task.clientName}"`,
            `"${task.clientContact}"`,
            `"${task.description}"`,
            task.startDate,
            task.endDate,
            task.taskIncome,
            task.status,
            task.createdAt
        ].join(','))
    ].join('\n');
    
    try {
        fs.writeFileSync(csvFile, csvContent);
        console.log(`✅ Tasks exported to ${csvFile}`);
    } catch (error) {
        console.log(`❌ Error exporting to CSV: ${error.message}`);
    }
}

function showHelp() {
    console.log(`
📊 Professional Task Management CLI - Usage:

Basic Commands:
  node todo.js list                    - List all tasks
  node todo.js list <filter>           - List tasks by filter (completed|pending|progress)
  node todo.js show <number>           - Show task details
  node todo.js search <query>          - Search tasks
  node todo.js due [days]              - Show upcoming tasks (default: 7 days)
  node todo.js income                  - Show income summary
  node todo.js export                  - Export tasks to CSV
  node todo.js help                    - Show this help

Task Management:
  node todo.js add                     - Add a new task (interactive)
  node todo.js remove <number>         - Remove a task
  node todo.js status <number> <status>- Update task status
  node todo.js edit <number> <field> <value> - Edit task field

Field names for editing:
  clientName, clientContact, taskName, description, 
  startDate, endDate, taskIncome, status

Status options: pending, in-progress, completed

Examples:
  node todo.js add
  node todo.js list completed
  node todo.js status 1 completed
  node todo.js edit 1 taskIncome 1500
  node todo.js search "website"
  node todo.js due 14
  node todo.js export
    `);
}

// Interactive add function
function interactiveAdd() {
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    console.log('\n➕ Add New Task:\n');

    const questions = [
        'Client Name: ',
        'Client Contact (email/phone): ',
        'Task Name: ',
        'Description: ',
        'Start Date (YYYY-MM-DD): ',
        'End Date (YYYY-MM-DD): ',
        'Task Income: $'
    ];

    const answers = [];

    function askQuestion(index) {
        if (index < questions.length) {
            rl.question(questions[index], (answer) => {
                if (answer.trim() === '') {
                    console.log('❌ This field is required. Please enter a value.');
                    askQuestion(index);
                } else {
                    answers.push(answer.trim());
                    askQuestion(index + 1);
                }
            });
        } else {
            rl.close();
            addTask(...answers);
        }
    }

    askQuestion(0);
}

// Load tasks when the program starts
tasks = loadTasks();

// Handle command line arguments
const command = process.argv[2];
const arg1 = process.argv[3];
const arg2 = process.argv[4];
const arg3 = process.argv.slice(5).join(' ');

switch (command) {
    case 'list':
        listTasks(arg1 || 'all');
        break;
        
    case 'add':
        interactiveAdd();
        break;
    
    case 'edit':
        const editIndex = parseInt(arg1) - 1;
        editTask(editIndex, arg2, arg3);
        break;
        
    case 'status':
        const statusIndex = parseInt(arg1) - 1;
        updateTaskStatus(statusIndex, arg2);
        break;
        
    case 'remove':
        const removeIndex = parseInt(arg1) - 1;
        removeTask(removeIndex);
        break;
        
    case 'show':
        const showIndex = parseInt(arg1) - 1;
        showTaskDetails(showIndex);
        break;
        
    case 'search':
        searchTasks(arg1);
        break;
        
    case 'due':
        const days = parseInt(arg1) || 7;
        getUpcomingTasks(days);
        break;
        
    case 'income':
        calculateTotalIncome();
        break;
        
    case 'export':
        exportToCSV();
        break;
        
    case 'help':
    default:
        showHelp();
        break;
}