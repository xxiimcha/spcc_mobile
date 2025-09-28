# Professor Schedule App

A React Native Expo application for professors to view their class schedules. The app provides real-time schedule updates through Firebase and includes three main modules: Login, Dashboard, and Full Schedule View.

## Features

### 🔐 Authentication Module

- Secure login with Firebase Authentication
- Professor account management
- Persistent login sessions

### 📊 Dashboard Module

- Today's schedule overview
- Current class indicator
- Upcoming classes for the day
- Completed classes tracking
- Real-time updates

### 📅 Full Schedule Module

- Weekly schedule view
- Navigate between weeks
- Complete semester overview
- Interactive schedule cards
- Room and time information

## Firebase Setup

### 1. Firebase Configuration

Update the `firebase.ts` file with your Firebase project configuration:

```typescript
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id",
};
```

### 2. Firestore Collections Structure

#### Professors Collection (`professors`)

```javascript
{
  id: "professor_id",
  email: "professor@university.edu",
  name: "Dr. John Smith",
  department: "Computer Science",
  employeeId: "EMP001"
}
```

#### Rooms Collection (`rooms`)

```javascript
{
  id: "room_id",
  name: "Room 101",
  building: "Science Building",
  capacity: 50,
  type: "lecture" // or "lab" or "seminar"
}
```

#### Schedules Collection (`schedules`)

```javascript
{
  id: "schedule_id",
  professorId: "professor_id",
  roomId: "room_id",
  subject: "Data Structures",
  courseCode: "CS201",
  startTime: "09:00",
  endTime: "10:30",
  dayOfWeek: 1, // 0 = Sunday, 1 = Monday, etc.
  date: "2024-01-15", // YYYY-MM-DD format
  semester: "Spring 2024",
  academicYear: "2023-2024"
}
```

### 3. Firebase Security Rules

#### Firestore Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Professors can only read their own data
    match /professors/{professorId} {
      allow read, write: if request.auth != null && request.auth.uid == professorId;
    }

    // Professors can read all rooms
    match /rooms/{roomId} {
      allow read: if request.auth != null;
    }

    // Professors can only read their own schedules
    match /schedules/{scheduleId} {
      allow read: if request.auth != null &&
        resource.data.professorId == request.auth.uid;
    }
  }
}
```

#### Authentication Rules

- Enable Email/Password authentication in Firebase Console
- Set up user accounts for professors

## Installation & Setup

### Prerequisites

- Node.js (v16 or higher)
- Expo CLI
- Firebase project
- Android Studio / Xcode (for device testing)

### Installation Steps

1. **Clone and Install Dependencies**

   ```bash
   cd ProfessorScheduleApp
   npm install
   ```

2. **Configure Firebase**

   - Update `firebase.ts` with your Firebase configuration
   - Set up Firestore collections as described above
   - Configure security rules

3. **Run the Application**

   ```bash
   # Start the development server
   npm start

   # Run on Android
   npm run android

   # Run on iOS
   npm run ios

   # Run on web
   npm run web
   ```

## Project Structure

```
ProfessorScheduleApp/
├── src/
│   ├── components/
│   │   ├── ScheduleCard.tsx
│   │   └── WeeklyScheduleView.tsx
│   ├── contexts/
│   │   └── AuthContext.tsx
│   ├── navigation/
│   │   └── AppNavigator.tsx
│   ├── screens/
│   │   ├── DashboardScreen.tsx
│   │   ├── LoadingScreen.tsx
│   │   ├── LoginScreen.tsx
│   │   └── ScheduleScreen.tsx
│   ├── services/
│   │   └── scheduleService.ts
│   └── types/
│       └── index.ts
├── firebase.ts
├── App.tsx
└── package.json
```

## Key Features

### Real-time Updates

- Schedules update automatically when changes are made in Firebase
- No need to refresh the app manually

### Responsive Design

- Optimized for mobile devices
- Clean and intuitive user interface
- Material Design principles

### Offline Support

- Cached authentication state
- Graceful handling of network issues

### Performance

- Efficient data loading
- Optimized rendering for large schedules
- Smooth navigation between screens

## Usage

1. **Login**: Professors log in with their university email and password
2. **Dashboard**: View today's schedule with current and upcoming classes
3. **Full Schedule**: Navigate through weekly views of the entire semester
4. **Real-time Updates**: Schedules automatically update when changes occur

## Development

### Adding New Features

- Follow the existing component structure
- Use TypeScript for type safety
- Implement proper error handling
- Add loading states for better UX

### Testing

- Test on both Android and iOS devices
- Verify Firebase integration
- Check offline functionality
- Validate real-time updates

## Support

For issues or questions:

1. Check Firebase configuration
2. Verify Firestore data structure
3. Ensure proper security rules
4. Check network connectivity

## License

This project is created for educational and institutional use.
