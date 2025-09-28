# Sample Data for Testing

Use this sample data to populate your Firebase Firestore collections for testing the Professor Schedule App.

## Professors Collection

```javascript
// Document ID: professor1
{
  "email": "john.smith@university.edu",
  "name": "Dr. John Smith",
  "department": "Computer Science",
  "employeeId": "EMP001"
}

// Document ID: professor2
{
  "email": "sarah.johnson@university.edu",
  "name": "Dr. Sarah Johnson",
  "department": "Mathematics",
  "employeeId": "EMP002"
}

// Document ID: professor3
{
  "email": "michael.brown@university.edu",
  "name": "Prof. Michael Brown",
  "department": "Physics",
  "employeeId": "EMP003"
}
```

## Rooms Collection

```javascript
// Document ID: room1
{
  "name": "Room 101",
  "building": "Science Building",
  "capacity": 50,
  "type": "lecture"
}

// Document ID: room2
{
  "name": "Lab 205",
  "building": "Engineering Building",
  "capacity": 30,
  "type": "lab"
}

// Document ID: room3
{
  "name": "Room 301",
  "building": "Main Building",
  "capacity": 100,
  "type": "lecture"
}

// Document ID: room4
{
  "name": "Seminar Room A",
  "building": "Library Building",
  "capacity": 20,
  "type": "seminar"
}
```

## Schedules Collection

```javascript
// Document ID: schedule1
{
  "professorId": "professor1",
  "roomId": "room1",
  "subject": "Data Structures and Algorithms",
  "courseCode": "CS201",
  "startTime": "09:00",
  "endTime": "10:30",
  "dayOfWeek": 1, // Monday
  "date": "2024-01-15",
  "semester": "Spring 2024",
  "academicYear": "2023-2024"
}

// Document ID: schedule2
{
  "professorId": "professor1",
  "roomId": "room2",
  "subject": "Programming Lab",
  "courseCode": "CS201L",
  "startTime": "14:00",
  "endTime": "16:00",
  "dayOfWeek": 1, // Monday
  "date": "2024-01-15",
  "semester": "Spring 2024",
  "academicYear": "2023-2024"
}

// Document ID: schedule3
{
  "professorId": "professor1",
  "roomId": "room1",
  "subject": "Software Engineering",
  "courseCode": "CS301",
  "startTime": "10:45",
  "endTime": "12:15",
  "dayOfWeek": 2, // Tuesday
  "date": "2024-01-16",
  "semester": "Spring 2024",
  "academicYear": "2023-2024"
}

// Document ID: schedule4
{
  "professorId": "professor2",
  "roomId": "room3",
  "subject": "Calculus II",
  "courseCode": "MATH202",
  "startTime": "08:00",
  "endTime": "09:30",
  "dayOfWeek": 1, // Monday
  "date": "2024-01-15",
  "semester": "Spring 2024",
  "academicYear": "2023-2024"
}

// Document ID: schedule5
{
  "professorId": "professor2",
  "roomId": "room4",
  "subject": "Advanced Mathematics",
  "courseCode": "MATH401",
  "startTime": "13:00",
  "endTime": "14:30",
  "dayOfWeek": 3, // Wednesday
  "date": "2024-01-17",
  "semester": "Spring 2024",
  "academicYear": "2023-2024"
}

// Document ID: schedule6
{
  "professorId": "professor3",
  "roomId": "room1",
  "subject": "Physics I",
  "courseCode": "PHYS101",
  "startTime": "11:00",
  "endTime": "12:30",
  "dayOfWeek": 1, // Monday
  "date": "2024-01-15",
  "semester": "Spring 2024",
  "academicYear": "2023-2024"
}
```

## Authentication Users

Create these users in Firebase Authentication:

1. **Email**: john.smith@university.edu
   **Password**: password123
   **UID**: professor1

2. **Email**: sarah.johnson@university.edu  
   **Password**: password123
   **UID**: professor2

3. **Email**: michael.brown@university.edu
   **Password**: password123  
   **UID**: professor3

## How to Add Sample Data

### Method 1: Firebase Console

1. Go to Firebase Console > Firestore Database
2. Create collections: `professors`, `rooms`, `schedules`
3. Add documents with the IDs and data above

### Method 2: Firebase Admin SDK

```javascript
// Use Firebase Admin SDK to bulk import data
const admin = require("firebase-admin");
const serviceAccount = require("./path/to/serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

// Add professors
await db.collection("professors").doc("professor1").set({
  email: "john.smith@university.edu",
  name: "Dr. John Smith",
  department: "Computer Science",
  employeeId: "EMP001",
});

// Add rooms and schedules similarly...
```

### Method 3: Firebase CLI

```bash
# Export sample data to JSON and import
firebase firestore:export ./backup
# Modify the exported data and import
firebase firestore:import ./backup
```

## Testing Scenarios

1. **Login Test**: Use any of the professor emails with password "password123"
2. **Dashboard Test**: Check if today's schedule appears correctly
3. **Schedule View Test**: Navigate through different weeks
4. **Real-time Test**: Update a schedule in Firebase and see if it updates in the app
5. **Offline Test**: Turn off internet and check if app still works

## Notes

- Make sure the `date` field in schedules matches the current date for testing today's schedule
- Adjust `dayOfWeek` values (0=Sunday, 1=Monday, etc.) based on your test dates
- The `professorId` in schedules must match the document ID in the professors collection
- The `roomId` in schedules must match the document ID in the rooms collection
