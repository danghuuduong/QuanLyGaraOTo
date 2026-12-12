# Project Context

## Architecture and Technology

- **Frontend**: Next.js 16.5.1, React 19.3.1, TypeScript
- **Backend**: Node.js, Express (via Next.js API routes)
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: NextAuth.js
- **UI Components**: Ant Design, Lucide React icons
- **Styling**: Tailwind CSS
- **State Management**: React Context API

## Folder Structure

- `src/app`: Next.js application pages and routes
- `src/components`: Reusable UI components
- `src/models`: Mongoose models
- `src/lib`: Utility libraries and helper functions
- `src/types`: TypeScript type definitions
- `src/modules`: Feature-specific modules with components and services

## Features and Business Logic

### Implemented Features

1. **Authentication System**:
   - User login/logout
   - Role-based access control (admin/staff)

2. **Inventory Management**:
   - Material tracking (code, name, stock levels)
   - Stock receipts and imports
   - Low stock alerts

3. **Customer Management**:
   - Customer records
   - Company associations

4. **Employee Management**:
   - Employee records
   - Leave management
   - Salary transactions

5. **Repair History Tracking**:
   - Repair records
   - Historical data

6. **Financial Overview**:
   - Transaction tracking
   - Financial summaries

### In Development

1. **Purchase/Sale Tracking**: Basic UI implemented but needs backend integration

### Not Implemented

1. **Detailed financial reporting
2. **Advanced analytics dashboard
3. **Notification system

## Database Models and Relationships

### User Model

- `name`: String (required)
- `email`: String (unique, optional)
- `phone`: String (unique, optional)
- `passwordHash`: String (required)
- `role`: Enum ('admin' | 'staff')
- `isActive`: Boolean (default: true)

### Material Model

- `code`: String (required, unique)
- `name`: String (required, unique)
- `stock`: Number (required, min: 0)
- `importPrice`: Number (required, min: 0)
- `minStock`: Number (default: 0)
- `lastImportedAt`: Date (required)

### StockReceipt Model

- `materialId`: Reference to Material (required)
- `quantity`: Number (required, min: 0)
- `importPrice`: Number (required, min: 0)
- `importedAt`: Date (required)
- `createdBy`: Reference to User

### Company Model

- `name`: String (required, unique)
- `address`: String
- `phone`: String
- `representative`: String

### Customer Model

- `name`: String (required)
- `plate`: String (required)
- `companyName`: String

## API Architecture

The API is built using Next.js API routes with the following structure:

- `api/auth/[...nextauth]`: Authentication routes
- `api/materials`: Material management endpoints
- `api/customers`: Customer management endpoints
- `api/employees`: Employee management endpoints
- `api/repair-history`: Repair history endpoints
- `api/overview`: Overview and summary data

### Data Flow

1. Frontend components make API calls to Next.js API routes
2. API routes interact with Mongoose models
3. Mongoose models interact with MongoDB database
4. Responses are returned to frontend components

## Code Rules

- All responses must be in Vietnamese
- Responses should be concise and to the point
- Only answer what is asked
- Follow the project's naming conventions
- Components should be reusable where possible
- Business logic should be separated from UI components

## UI/UX Guidelines

- Use Ant Design components for consistency
- Follow Tailwind CSS naming conventions for custom styles
- Maintain consistent spacing and padding
- Use Lucide React icons for visual elements
- Ensure mobile responsiveness

## Architectural Decisions

1. **Next.js for Full-Stack Development**: Chosen for its integrated API routes and React server components
2. **MongoDB for Data Storage**: Selected for its flexibility with schema design and ease of use
3. **Mongoose ODM**: Used to provide a structured approach to MongoDB interactions
4. **NextAuth.js for Authentication**: Chosen for its simplicity and integration with Next.js
5. **Modular Structure**: Organized by feature to improve maintainability and scalability

## Security Considerations

- Environment variables for sensitive data
- Input validation on both client and server
- Role-based access control
- Password hashing

## Performance Considerations

- Indexing on frequently queried fields
- Pagination for large datasets
- Caching strategies for frequently accessed data

## Testing Strategy

- Unit tests for critical functions
- Integration tests for API endpoints
- End-to-end tests for key user flows

## Deployment Strategy

- Continuous Integration/Continuous Deployment (CI/CD) pipeline
- Environment-based configuration
- Health checks and monitoring

## Future Enhancements

1. **Advanced Analytics**: Implement more sophisticated data analysis
2. **Reporting**: Generate detailed reports for various aspects of the business
3. **Notification System**: Implement real-time notifications for important events
4. **Mobile Application**: Develop a companion mobile app
5. **API Documentation**: Implement Swagger or similar for API documentation

## Open Questions

1. Detailed business requirements for financial reporting
2. Specific analytics requirements
3. Notification system specifications
4. Mobile app requirements
5. API documentation standards and tools

## Known Issues

1. Purchase/Sale tracking needs backend integration
2. Detailed financial reporting not yet implemented
3. Advanced analytics dashboard not yet implemented
4. Notification system not yet implemented

## Dependencies

- @ant-design/icons: ^6.3.4
- @ant-design/nextjs-registry: ^1.3.0
- antd: ^6.7.3
- bcryptjs: ^3.0.3
- dayjs: ^1.11.23
- lucide-react: ^1.89.0
- mongoose: ^9.13.3
- next: 16.5.1
- next-auth: ^4.24.15
- react: ^19.3.1
- react-dom: ^19.3.1
- zod: ^3.25.76

- @tailwindcss/postcss: ^4.3.5
- @types/bcryptjs: ^2.4.6
- @types/node: ^22.15.0
- @types/react: ^19.1.0
- @types/react-dom: ^19.1.0
- dotenv: ^16.5.0
- eslint: ^9.26.0
- eslint-config-next: 16.5.1
- tailwindcss: ^4.3.5
- tsx: ^4.19.4
- typescript: ^5.8.3