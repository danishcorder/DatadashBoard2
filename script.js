class AnalyticsDashboard {
    constructor() {
        this.files = [];
        this.data = [];
        this.charts = {};
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        const fileInput = document.getElementById('fileInput');
        const uploadArea = document.querySelector('.upload-area');
        const processBtn = document.getElementById('processBtn');
        const loadSampleBtn = document.getElementById('loadSampleBtn');

        fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        processBtn.addEventListener('click', () => this.processFiles());
        loadSampleBtn.addEventListener('click', () => this.loadSampleData());

        // Drag and drop
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });

        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });

        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            this.handleFileDrop(e);
        });
    }

    handleFileSelect(e) {
        this.addFiles(Array.from(e.target.files));
    }

    handleFileDrop(e) {
        this.addFiles(Array.from(e.dataTransfer.files));
    }

    addFiles(files) {
        const validFiles = files.filter(file =>
            file.type === 'text/csv' ||
            file.name.endsWith('.csv') ||
            file.name.endsWith('.xlsx') ||
            file.name.endsWith('.xls')
        );

        validFiles.forEach(file => {
            if (!this.files.find(f => f.name === file.name)) {
                this.files.push(file);
            }
        });

        this.updateFileList();
    }

    updateFileList() {
        const fileList = document.getElementById('fileList');
        fileList.innerHTML = '';

        this.files.forEach((file, index) => {
            const fileItem = document.createElement('div');
            fileItem.className = 'file-item';
            fileItem.innerHTML = `
                <span class="file-name">${file.name}</span>
                <span class="remove-file" onclick="dashboard.removeFile(${index})">×</span>
            `;
            fileList.appendChild(fileItem);
        });

        document.getElementById('processBtn').disabled = this.files.length === 0;
    }

    removeFile(index) {
        this.files.splice(index, 1);
        this.updateFileList();
    }

    async loadSampleData() {
        const loadSampleBtn = document.getElementById('loadSampleBtn');
        loadSampleBtn.textContent = 'Loading...';
        loadSampleBtn.disabled = true;

        try {
            const response = await fetch('sample_data.csv');
            if (!response.ok) {
                throw new Error('Sample data file not found');
            }
            const csvText = await response.text();

            this.data = Papa.parse(csvText, {
                header: true,
                skipEmptyLines: true
            }).data.filter(row => Object.keys(row).length > 0);

            if (this.data.length > 0) {
                this.processData();
                this.createCharts();
            } else {
                alert('No valid data found in sample file.');
            }
        } catch (error) {
            console.error('Error loading sample data:', error);
            alert('Error loading sample data. Please check if sample_data.csv exists.');
        } finally {
            loadSampleBtn.textContent = 'Load Sample Data';
            loadSampleBtn.disabled = false;
        }
    }

    async processFiles() {
        this.data = [];
        document.getElementById('processBtn').textContent = 'Processing...';
        document.getElementById('processBtn').disabled = true;

        try {
            for (const file of this.files) {
                const fileData = await this.parseFile(file);
                this.data.push(...fileData);
            }

            if (this.data.length > 0) {
                this.processData();
                this.createCharts();
            } else {
                alert('No valid data found in the uploaded files. Please check the file format.');
            }
        } catch (error) {
            console.error('Error processing files:', error);
            alert('Error processing files. Please check the console for details.');
        } finally {
            document.getElementById('processBtn').textContent = 'Process Files';
            document.getElementById('processBtn').disabled = false;
        }
    }

    async parseFile(file) {
        return new Promise((resolve, reject) => {
            if (file.name.endsWith('.csv') || file.type === 'text/csv') {
                Papa.parse(file, {
                    header: true,
                    complete: (results) => {
                        resolve(results.data.filter(row => Object.keys(row).length > 0));
                    },
                    error: reject
                });
            } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    try {
                        const data = new Uint8Array(e.target.result);
                        const workbook = XLSX.read(data, { type: 'array' });
                        const sheetName = workbook.SheetNames[0];
                        const worksheet = workbook.Sheets[sheetName];
                        const jsonData = XLSX.utils.sheet_to_json(worksheet);
                        resolve(jsonData);
                    } catch (error) {
                        reject(error);
                    }
                };
                reader.readAsArrayBuffer(file);
            } else {
                reject(new Error('Unsupported file type'));
            }
        });
    }

    processData() {
        // Normalize column names
        this.data = this.data.map(row => {
            const normalized = {};
            Object.keys(row).forEach(key => {
                const lowerKey = key.toLowerCase().trim();
                if (lowerKey.includes('depart')) normalized.department = row[key];
                else if (lowerKey.includes('student') || lowerKey.includes('name')) normalized.studentName = row[key];
                else if (lowerKey.includes('grade') || lowerKey.includes('score') || lowerKey.includes('mark')) normalized.grade = parseFloat(row[key]) || 0;
                else if (lowerKey.includes('subject')) normalized.subject = row[key];
            });
            return normalized;
        }).filter(row => row.department && row.grade !== undefined);

        // Calculate statistics
        const departments = [...new Set(this.data.map(d => d.department))];
        const totalStudents = this.data.length;
        const avgPerformance = (this.data.reduce((sum, d) => sum + d.grade, 0) / totalStudents * 100).toFixed(1);

        document.getElementById('totalStudents').textContent = totalStudents;
        document.getElementById('totalDepartments').textContent = departments.length;
        document.getElementById('avgPerformance').textContent = `${avgPerformance}%`;
    }

    createCharts() {
        this.destroyCharts();

        this.createDeptPieChart();
        this.createPerformanceDonutChart();
        this.createDeptBarChart();
        this.createGradeHistogram();
    }

    destroyCharts() {
        Object.values(this.charts).forEach(chart => chart.destroy());
        this.charts = {};
    }

    createDeptPieChart() {
        const deptCounts = {};
        this.data.forEach(d => {
            deptCounts[d.department] = (deptCounts[d.department] || 0) + 1;
        });

        const ctx = document.getElementById('deptPieChart').getContext('2d');
        this.charts.deptPie = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: Object.keys(deptCounts),
                datasets: [{
                    data: Object.values(deptCounts),
                    backgroundColor: [
                        '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
                        '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    createPerformanceDonutChart() {
        const categories = { 'A (90-100)': 0, 'B (80-89)': 0, 'C (70-79)': 0, 'D (60-69)': 0, 'F (0-59)': 0 };
        this.data.forEach(d => {
            const grade = d.grade;
            if (grade >= 90) categories['A (90-100)']++;
            else if (grade >= 80) categories['B (80-89)']++;
            else if (grade >= 70) categories['C (70-79)']++;
            else if (grade >= 60) categories['D (60-69)']++;
            else categories['F (0-59)']++;
        });

        const ctx = document.getElementById('performanceDonutChart').getContext('2d');
        this.charts.performanceDonut = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(categories),
                datasets: [{
                    data: Object.values(categories),
                    backgroundColor: [
                        '#28A745', '#20C997', '#17A2B8', '#FFC107', '#DC3545'
                    ],
                    borderWidth: 3,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                cutout: '60%',
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    createDeptBarChart() {
        const deptAvgs = {};
        const deptCounts = {};

        this.data.forEach(d => {
            if (!deptAvgs[d.department]) {
                deptAvgs[d.department] = 0;
                deptCounts[d.department] = 0;
            }
            deptAvgs[d.department] += d.grade;
            deptCounts[d.department]++;
        });

        Object.keys(deptAvgs).forEach(dept => {
            deptAvgs[dept] = deptAvgs[dept] / deptCounts[dept];
        });

        const ctx = document.getElementById('deptBarChart').getContext('2d');
        this.charts.deptBar = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: Object.keys(deptAvgs),
                datasets: [{
                    label: 'Average Grade',
                    data: Object.values(deptAvgs),
                    backgroundColor: [
                        '#667EEA', '#764BA2', '#F093FB', '#F5576C',
                        '#4FACFE', '#00F2FE', '#43E97B', '#38F9D7'
                    ],
                    borderWidth: 1,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100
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

    createGradeHistogram() {
        const gradeRanges = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
        const histogramData = new Array(10).fill(0);

        this.data.forEach(d => {
            const grade = Math.floor(d.grade / 10) * 10;
            const index = Math.min(Math.floor(grade / 10), 9);
            histogramData[index]++;
        });

        const labels = gradeRanges.slice(0, -1).map((start, i) => `${start}-${start + 9}`);

        const ctx = document.getElementById('gradeHistogram').getContext('2d');
        this.charts.gradeHistogram = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Number of Students',
                    data: histogramData,
                    backgroundColor: [
                        '#E74C3C', '#E67E22', '#F39C12', '#F1C40F',
                        '#27AE60', '#16A085', '#3498DB', '#9B59B6',
                        '#34495E', '#95A5A6'
                    ],
                    borderWidth: 1,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: {
                        beginAtZero: true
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
}

// Initialize dashboard
const dashboard = new AnalyticsDashboard();
