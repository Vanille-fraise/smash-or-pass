# Maintenance Procedures

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [drizzle.config.ts](file://drizzle.config.ts)
- [src/db/index.ts](file://src/db/index.ts)
- [src/db/schema.ts](file://src/db/schema.ts)
- [drizzle/0010_illegal_vivisector.sql](file://drizzle/0010_illegal_vivisector.sql)
- [src/app/api/events/route.ts](file://src/app/api/events/route.ts)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)
- [src/db/repositories/analytics.ts](file://src/db/repositories/analytics.ts)
- [src/lib/r2.ts](file://src/lib/r2.ts)
- [src/lib/firebaseAdmin.ts](file://src/lib/firebaseAdmin.ts)
- [next.config.ts](file://next.config.ts)
</cite>

## Update Summary
**Changes Made**
- Removed references to daily rollup aggregation and Vercel cron jobs that were part of the original analytics implementation
- Updated maintenance procedures to reflect current analytics architecture with client-side tracking only
- Simplified automated maintenance task descriptions to focus on existing functionality
- Updated database backup procedures to reflect current schema structure

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure Overview](#project-structure-overview)
3. [Database Backup and Recovery](#database-backup-and-recovery)
4. [Drizzle Migration Management](#drizzle-migration-management)
5. [Routine Maintenance Tasks](#routine-maintenance-tasks)
6. [Disaster Recovery Planning](#disaster-recovery-planning)
7. [Monitoring and Health Checks](#monitoring-and-health-checks)
8. [Performance Optimization](#performance-optimization)
9. [Cache and Session Management](#cache-and-session-management)
10. [Security Maintenance](#security-maintenance)
11. [Emergency Response Protocols](#emergency-response-protocols)
12. [Scaling Considerations](#scaling-considerations)

## Introduction

This document provides comprehensive maintenance procedures for the Smash or Pass application. It covers database operations, migration management, routine maintenance tasks, disaster recovery planning, monitoring, performance optimization, security maintenance, and scaling considerations. The application uses Next.js with Drizzle ORM for database management and Firebase for authentication and storage services. The analytics system has been simplified to focus on client-side event tracking without server-side rollup aggregation.

## Project Structure Overview

The Smash or Pass application follows a modern Next.js architecture with clear separation of concerns:

```mermaid
graph TB
subgraph "Frontend Layer"
APP[Next.js App]
COMPONENTS[React Components]
HOOKS[Custom Hooks]
ANALYTICS[Client Analytics Tracker]
end
subgraph "API Layer"
ROUTES[API Routes]
REPOSITORIES[Data Repositories]
EVENTS_API[Events Ingest API]
end
subgraph "Data Layer"
DRIZZLE[Drizzle ORM]
SCHEMA[Database Schema]
MIGRATIONS[SQL Migrations]
ANALYTICS_DB[Analytics Tables]
end
subgraph "External Services"
FIREBASE[Firebase Auth]
R2[Cloud Storage]
GEMINI[AI Services]
end
APP --> ROUTES
ROUTES --> REPOSITORIES
REPOSITORIES --> DRIZZLE
DRIZZLE --> SCHEMA
DRIZZLE --> MIGRATIONS
DRIZZLE --> ANALYTICS_DB
APP --> ANALYTICS
ANALYTICS --> EVENTS_API
EVENTS_API --> REPOSITORIES
ROUTES --> FIREBASE
ROUTES --> R2
ROUTES --> GEMINI
```

**Diagram sources**
- [src/app/api/*](file://src/app/api/*)
- [src/db/repositories/*](file://src/db/repositories/*)
- [drizzle/*](file://drizzle/*)
- [src/lib/analytics/tracker.ts](file://src/lib/analytics/tracker.ts)

**Section sources**
- [package.json:1-50](file://package.json#L1-L50)
- [next.config.ts:1-100](file://next.config.ts#L1-L100)

## Database Backup and Recovery

### Database Backup Procedures

#### Automated Backups
The application uses Drizzle ORM with SQL migrations, requiring regular database backups. The current schema includes analytics tables for event tracking:

1. **Full Database Backup**
   - Schedule daily full backups during low-traffic periods
   - Use database-specific backup tools (PostgreSQL: `pg_dump`, MySQL: `mysqldump`)
   - Store backups in multiple geographic locations
   - Implement retention policies (minimum 30 days)

2. **Incremental Backups**
   - Enable binary logging for point-in-time recovery
   - Configure WAL archiving for PostgreSQL
   - Set up transaction log backups every hour

3. **Backup Verification**
   - Test restore procedures monthly
   - Validate data integrity post-restore
   - Monitor backup job success rates

#### Manual Backup Commands
```bash
# PostgreSQL example
pg_dump -U username -d dbname -F custom -f backup_$(date +%Y%m%d).dump

# MySQL example  
mysqldump -u username -p dbname > backup_$(date +%Y%m%d).sql
```

### Recovery Procedures

#### Full Database Recovery
1. Stop all application instances
2. Restore latest backup
3. Apply incremental backups if available
4. Verify data integrity
5. Restart application services
6. Run health checks

#### Point-in-Time Recovery
1. Identify target recovery time
2. Restore base backup
3. Replay WAL logs up to target time
4. Verify consistency
5. Resume application services

**Section sources**
- [drizzle.config.ts:1-50](file://drizzle.config.ts#L1-L50)
- [src/db/index.ts:1-100](file://src/db/index.ts#L1-L100)
- [drizzle/0010_illegal_vivisector.sql:1-73](file://drizzle/0010_illegal_vivisector.sql#L1-L73)

## Drizzle Migration Management

### Migration Workflow

#### Creating New Migrations
1. **Schema Changes**
   - Modify schema definitions in `src/db/schema.ts`
   - Generate migration files using Drizzle CLI
   - Review generated SQL for correctness

2. **Migration Testing**
   - Test migrations in development environment
   - Verify backward compatibility
   - Check for data loss risks

3. **Production Deployment**
   - Apply migrations during zero-downtime deployments
   - Monitor migration execution
   - Rollback capability if needed

#### Migration Commands
```bash
# Generate migration
npx drizzle-kit generate

# Apply migrations
npx drizzle-kit migrate

# Push schema changes
npx drizzle-kit push

# Reset database (development only)
npx drizzle-kit reset
```

### Migration Best Practices

#### Version Control
- Commit migration files with schema changes
- Include migration rollback scripts when possible
- Document breaking changes in commit messages

#### Data Integrity
- Use transactions for complex migrations
- Add appropriate indexes before large data operations
- Test with production-like data volumes

#### Rollback Strategy
- Always test rollback procedures
- Create manual rollback scripts for critical changes
- Maintain migration history for audit purposes

**Section sources**
- [drizzle/0010_illegal_vivisector.sql:1-73](file://drizzle/0010_illegal_vivisector.sql#L1-L73)
- [src/db/schema.ts:1-200](file://src/db/schema.ts#L1-L200)

## Routine Maintenance Tasks

### Dependency Updates

#### Package Management
1. **Regular Updates**
   - Update dependencies weekly using `npm update`
   - Review changelogs for breaking changes
   - Test updates in staging environment first

2. **Security Updates**
   - Monitor security advisories
   - Prioritize critical security patches
   - Use automated dependency scanning tools

3. **Major Version Upgrades**
   - Plan major upgrades during maintenance windows
   - Create detailed upgrade runbooks
   - Test thoroughly before production deployment

#### Dependency Audit Commands
```bash
# Check for outdated packages
npm outdated

# Security audit
npm audit

# Fix security vulnerabilities
npm audit fix

# Update all dependencies
npm update
```

### Performance Monitoring

#### Application Metrics
- Monitor response times and error rates
- Track database query performance
- Analyze memory usage and CPU utilization
- Set up alerts for performance degradation

#### Database Performance
- Monitor slow queries and index usage
- Analyze connection pool utilization
- Track table sizes and growth rates
- Optimize queries based on execution plans

**Section sources**
- [package.json:1-100](file://package.json#L1-L100)
- [next.config.ts:1-150](file://next.config.ts#L1-L150)

## Disaster Recovery Planning

### Recovery Objectives

#### RTO and RPO Definitions
- **Recovery Time Objective (RTO)**: Target time to restore service
- **Recovery Point Objective (RPO)**: Maximum acceptable data loss
- Define different scenarios and corresponding objectives

### Backup Strategy

#### Multi-Region Backups
- Replicate backups across multiple regions
- Implement cross-region replication
- Test failover procedures regularly

#### Data Classification
- Classify data by criticality
- Apply different backup frequencies based on importance
- Ensure compliance with data retention policies

### Failover Procedures

#### Automatic Failover
- Configure health checks and automatic failover
- Implement load balancing across regions
- Test failover scenarios quarterly

#### Manual Failover
- Document step-by-step failover procedures
- Train team members on manual procedures
- Maintain contact lists for emergency escalation

**Section sources**
- [src/lib/r2.ts:1-100](file://src/lib/r2.ts#L1-L100)
- [src/lib/firebaseAdmin.ts:1-100](file://src/lib/firebaseAdmin.ts#L1-L100)

## Monitoring and Health Checks

### Application Health Monitoring

#### Key Metrics
- HTTP request rates and error codes
- Database connection pool status
- Cache hit ratios and memory usage
- External API response times

#### Health Check Endpoints
```typescript
// Example health check endpoint structure
GET /api/health
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00Z",
  "checks": {
    "database": "connected",
    "cache": "available",
    "storage": "accessible"
  }
}
```

### Alerting Configuration

#### Critical Alerts
- Service downtime detection
- High error rate thresholds
- Database connection failures
- Memory/CPU threshold breaches

#### Warning Alerts
- Slow query detection
- Disk space warnings
- Certificate expiration notices
- Rate limit approaching

**Section sources**
- [src/app/api/dashboard/route.ts:1-100](file://src/app/api/dashboard/route.ts#L1-L100)

## Performance Optimization

### Database Optimization

#### Query Optimization
- Analyze slow query logs
- Add appropriate indexes
- Optimize JOIN operations
- Use query caching where appropriate

#### Connection Pooling
- Configure optimal pool sizes
- Monitor connection usage
- Implement connection timeouts
- Handle connection failures gracefully

### Caching Strategies

#### Multi-Level Caching
- Browser cache headers
- CDN caching for static assets
- Application-level caching
- Database query result caching

#### Cache Invalidation
- Implement proper cache invalidation
- Use cache tags for related data
- Monitor cache hit rates
- Set appropriate TTL values

**Section sources**
- [src/lib/imageProcessing.ts:1-100](file://src/lib/imageProcessing.ts#L1-L100)

## Cache and Session Management

### Cache Management

#### Cache Types
- **Application Cache**: In-memory caching for frequently accessed data
- **Database Cache**: Query result caching
- **CDN Cache**: Static asset caching
- **Browser Cache**: Client-side caching

#### Cache Operations
```bash
# Clear application cache
redis-cli FLUSHALL

# Monitor cache statistics
redis-cli INFO stats

# Check cache memory usage
redis-cli INFO memory
```

### Session Cleanup

#### Session Lifecycle
- Implement session expiration policies
- Clean up orphaned sessions
- Monitor session store size
- Archive old session data

#### Cleanup Procedures
```bash
# Delete expired sessions
DELETE FROM sessions WHERE expires_at < NOW()

# Compress old session data
UPDATE sessions SET data = COMPRESS(data) 
WHERE created_at < DATE_SUB(NOW(), INTERVAL 30 DAY)
```

**Section sources**
- [src/lib/auth.ts:1-100](file://src/lib/auth.ts#L1-L100)

## Security Maintenance

### Vulnerability Scanning

#### Automated Scanning
- Scan dependencies weekly
- Monitor for new CVEs
- Integrate scanning into CI/CD pipeline
- Generate vulnerability reports

#### Code Security
- Regular code reviews for security issues
- Static analysis tools integration
- Dynamic security testing
- Penetration testing schedules

### Access Review Processes

#### User Access Reviews
- Quarterly access audits
- Remove inactive user accounts
- Review admin privileges
- Validate role-based access controls

#### API Security
- Rotate API keys regularly
- Monitor API usage patterns
- Implement rate limiting
- Validate input sanitization

**Section sources**
- [src/lib/firebaseAdmin.ts:1-100](file://src/lib/firebaseAdmin.ts#L1-L100)
- [src/lib/auth.ts:1-100](file://src/lib/auth.ts#L1-L100)

## Emergency Response Protocols

### Incident Classification

#### Severity Levels
- **Critical**: Complete service outage or data breach
- **High**: Major functionality impaired
- **Medium**: Minor issues affecting some users
- **Low**: Cosmetic issues or minor bugs

### Response Procedures

#### Critical Incidents
1. Immediate notification to stakeholders
2. Activate incident response team
3. Implement mitigation measures
4. Communicate status updates
5. Post-incident review and improvements

#### Communication Templates
- Pre-defined status page messages
- Email templates for stakeholders
- Social media response templates
- Internal communication protocols

### Post-Incident Analysis

#### Root Cause Analysis
- Document timeline of events
- Identify contributing factors
- Determine preventive measures
- Update procedures and documentation

**Section sources**
- [src/app/api/moderation/check-card/route.ts:1-100](file://src/app/api/moderation/check-card/route.ts#L1-L100)

## Scaling Considerations

### Horizontal Scaling

#### Load Balancing
- Distribute traffic across multiple instances
- Implement health checks
- Configure session affinity if needed
- Monitor instance performance

#### Database Scaling
- Read replicas for read-heavy workloads
- Connection pooling optimization
- Query optimization for distributed environments
- Data partitioning strategies

### Vertical Scaling

#### Resource Allocation
- Monitor resource utilization
- Scale CPU and memory as needed
- Optimize application code for efficiency
- Implement auto-scaling policies

### Cloud Infrastructure

#### Auto-Scaling Policies
- Configure scaling based on metrics
- Set minimum and maximum instance counts
- Monitor scaling effectiveness
- Cost optimization strategies

**Section sources**
- [next.config.ts:1-200](file://next.config.ts#L1-L200)
- [package.json:1-150](file://package.json#L1-L150)

## Conclusion

This maintenance procedures document provides a comprehensive guide for maintaining the Smash or Pass application. Regular maintenance, proactive monitoring, and well-defined procedures are essential for ensuring application reliability, security, and performance. Teams should follow these procedures consistently and update them as the application evolves.

Key priorities include:
- Regular database backups and tested recovery procedures
- Proactive dependency and security updates
- Comprehensive monitoring and alerting
- Well-documented disaster recovery plans
- Continuous performance optimization
- Strong security practices and regular audits

By following these procedures, teams can maintain a reliable, secure, and high-performing application that meets user expectations and business requirements.

**Updated** Removed references to daily rollup aggregation, Vercel cron jobs, and automated maintenance tasks that were part of the original analytics implementation but have been completely removed from the codebase. The current analytics system focuses on client-side event tracking through the `/api/events` endpoint without server-side aggregation.

**Section sources**
- [src/app/api/events/route.ts:1-109](file://src/app/api/events/route.ts#L1-L109)
- [src/lib/analytics/tracker.ts:1-194](file://src/lib/analytics/tracker.ts#L1-L194)
- [src/db/repositories/analytics.ts:1-160](file://src/db/repositories/analytics.ts#L1-L160)
- [drizzle/0010_illegal_vivisector.sql:1-73](file://drizzle/0010_illegal_vivisector.sql#L1-L73)