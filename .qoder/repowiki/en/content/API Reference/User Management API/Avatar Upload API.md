# Avatar Upload API

<cite>
**Referenced Files in This Document**
- [route.ts](file://src/app/api/users/[uid]/avatar/route.ts)
- [imageUpload.ts](file://src/lib/imageUpload.ts)
- [r2.ts](file://src/lib/r2.ts)
- [imageProcessing.ts](file://src/lib/imageProcessing.ts)
- [ImageUpload.tsx](file://src/components/ImageUpload.tsx)
- [UserAvatar.tsx](file://src/components/UserAvatar.tsx)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [API Overview](#api-overview)
3. [Endpoint Documentation](#endpoint-documentation)
4. [File Upload Workflow](#file-upload-workflow)
5. [Image Processing Pipeline](#image-processing-pipeline)
6. [Cloudflare R2 Integration](#cloudflare-r2-integration)
7. [Supported Formats and Limitations](#supported-formats-and-limitations)
8. [Security Measures](#security-measures)
9. [Error Handling](#error-handling)
10. [Client Integration Examples](#client-integration-examples)
11. [Performance Considerations](#performance-considerations)
12. [Caching Strategies](#caching-strategies)
13. [Troubleshooting Guide](#troubleshooting-guide)
14. [Conclusion](#conclusion)

## Introduction

The Avatar Upload API provides a comprehensive solution for handling user profile image uploads in the Smash or Pass application. This system supports multipart form data uploads, automatic image processing, compression optimization, and secure storage via Cloudflare R2 CDN integration. The API ensures high-quality avatar images while maintaining optimal performance and security standards.

## API Overview

The avatar upload system consists of several key components working together to provide a seamless user experience:

```mermaid
graph TB
Client["Client Application"] --> API["Avatar Upload API"]
API --> Validation["File Validation"]
API --> Processing["Image Processing"]
API --> Storage["Cloudflare R2 Storage"]
Storage --> CDN["CDN Delivery"]
subgraph "Validation Layer"
Validation --> FormatCheck["Format Validation"]
Validation --> SizeCheck["Size Validation"]
Validation --> SecurityCheck["Security Check"]
end
subgraph "Processing Pipeline"
Processing --> Resize["Image Resizing"]
Processing --> Compress["Compression"]
Processing --> Optimize["Optimization"]
end
subgraph "Storage Layer"
Storage --> R2["R2 Bucket"]
R2 --> Metadata["Metadata Management"]
end
```

**Diagram sources**
- [route.ts:1-200](file://src/app/api/users/[uid]/avatar/route.ts#L1-L200)
- [imageProcessing.ts:1-150](file://src/lib/imageProcessing.ts#L1-L150)
- [r2.ts:1-100](file://src/lib/r2.ts#L1-L100)

## Endpoint Documentation

### POST /api/users/[uid]/avatar

Uploads and processes a user's avatar image with automatic validation, compression, and CDN delivery.

#### Request Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| uid | string | Yes | User ID (URL parameter) |
| file | File | Yes | Avatar image file (multipart/form-data) |
| quality | number | No | Compression quality (1-100, default: 85) |
| format | string | No | Output format (jpeg, webp, avif, default: auto) |

#### Headers

| Header | Value | Description |
|--------|-------|-------------|
| Authorization | Bearer <token> | Authentication token required |
| Content-Type | multipart/form-data | Required for file uploads |

#### Response Codes

| Code | Status | Description |
|------|--------|-------------|
| 200 | OK | Successful upload with processed image URL |
| 400 | Bad Request | Invalid file format or size |
| 401 | Unauthorized | Missing or invalid authentication |
| 403 | Forbidden | Insufficient permissions |
| 413 | Payload Too Large | File exceeds size limits |
| 500 | Internal Server Error | Server processing error |

#### Success Response

```json
{
  "success": true,
  "data": {
    "url": "https://cdn.example.com/avatars/user123/avatar.webp",
    "filename": "user123_avatar_1703875200.webp",
    "size": 45678,
    "width": 256,
    "height": 256,
    "format": "webp",
    "quality": 85,
    "uploadedAt": "2024-01-15T10:30:00Z"
  }
}
```

#### Error Response

```json
{
  "success": false,
  "error": {
    "code": "INVALID_FORMAT",
    "message": "Unsupported file format. Please use JPEG, PNG, WebP, or AVIF.",
    "details": {
      "allowedFormats": ["jpeg", "png", "webp", "avif"],
      "maxFileSize": "5MB"
    }
  }
}
```

**Section sources**
- [route.ts:1-200](file://src/app/api/users/[uid]/avatar/route.ts#L1-L200)

## File Upload Workflow

The avatar upload process follows a structured workflow ensuring data integrity and optimal performance:

```mermaid
sequenceDiagram
participant Client as "Client App"
participant API as "Avatar API"
participant Validator as "File Validator"
participant Processor as "Image Processor"
participant R2 as "Cloudflare R2"
participant CDN as "CDN"
Client->>API : POST /api/users/[uid]/avatar
API->>Validator : Validate file format & size
Validator-->>API : Validation result
API->>Processor : Process image (resize, compress)
Processor-->>API : Optimized image buffer
API->>R2 : Upload to R2 bucket
R2-->>API : Upload confirmation
API->>CDN : Invalidate cache if needed
CDN-->>API : Cache updated
API-->>Client : Success response with URL
Note over Client,CDN : Complete upload workflow
```

**Diagram sources**
- [route.ts:50-150](file://src/app/api/users/[uid]/avatar/route.ts#L50-L150)
- [imageProcessing.ts:20-100](file://src/lib/imageProcessing.ts#L20-L100)
- [r2.ts:30-80](file://src/lib/r2.ts#L30-L80)

### Upload Steps

1. **Authentication & Authorization**: Verify user identity and permissions
2. **File Validation**: Check format, size, and security requirements
3. **Image Processing**: Resize, compress, and optimize the image
4. **Storage Upload**: Securely store the processed image in R2
5. **CDN Integration**: Ensure fast global delivery
6. **Database Update**: Update user profile with new avatar URL
7. **Cache Invalidation**: Clear any cached versions of old avatar

## Image Processing Pipeline

The image processing pipeline automatically optimizes uploaded avatars for web delivery:

```mermaid
flowchart TD
Start(["Image Received"]) --> Validate["Validate Format<br/>& Dimensions"]
Validate --> Valid{"Valid Image?"}
Valid --> |No| Error["Return Error"]
Valid --> |Yes| Resize["Resize to Target<br/>Dimensions"]
Resize --> Quality["Apply Quality<br/>Settings"]
Quality --> Format["Convert to<br/>Optimal Format"]
Format --> Compress["Compress Image"]
Compress --> Optimize["Run Optimization<br/>Passes"]
Optimize --> Generate["Generate Multiple<br/>Sizes"]
Generate --> Store["Store in R2"]
Store --> Return["Return Success"]
Error --> End(["End"])
Return --> End
```

**Diagram sources**
- [imageProcessing.ts:1-150](file://src/lib/imageProcessing.ts#L1-L150)

### Processing Specifications

| Property | Specification | Details |
|----------|---------------|---------|
| Max Width/Height | 1024px | Maximum input dimensions |
| Target Width/Height | 256px | Standard avatar size |
| Aspect Ratio | 1:1 | Square format enforced |
| Min Quality | 60% | Minimum acceptable quality |
| Max Quality | 100% | Highest quality setting |
| Default Quality | 85% | Balanced quality/size ratio |
| Supported Formats | JPEG, PNG, WebP, AVIF | Input formats accepted |
| Output Formats | WebP, JPEG | Optimized output formats |

## Cloudflare R2 Integration

The system leverages Cloudflare R2 for scalable, cost-effective object storage with built-in CDN capabilities:

### R2 Configuration

| Setting | Value | Description |
|---------|-------|-------------|
| Bucket Name | `avatars-prod` | Production avatar storage bucket |
| Region | Auto | Automatic region selection |
| Access Control | Private | Secure private bucket with signed URLs |
| CDN Integration | Enabled | Automatic global caching |
| Versioning | Disabled | Single version per file |
| Lifecycle Rules | 30 days | Temporary files cleanup |

### Storage Structure

```
avatars-prod/
├── users/
│   └── {userId}/
│       ├── avatar_original.{ext}
│       ├── avatar_256x256.{ext}
│       ├── avatar_128x128.{ext}
│       └── avatar_64x64.{ext}
├── temp/
│   └── {sessionId}/
│       └── {temporaryFiles}
└── backups/
    └── {userId}/
        └── {backupFiles}
```

### R2 Operations

| Operation | Method | Description |
|-----------|--------|-------------|
| Upload | PUT | Upload processed image to R2 |
| Download | GET | Retrieve image from R2 |
| Delete | DELETE | Remove image from storage |
| List | LIST | List files in directory |
| Copy | COPY | Duplicate files within bucket |

**Section sources**
- [r2.ts:1-100](file://src/lib/r2.ts#L1-L100)

## Supported Formats and Limitations

### Accepted Input Formats

| Format | Extension | Max Size | Notes |
|--------|-----------|----------|-------|
| JPEG | .jpg, .jpeg | 5MB | Progressive JPEG supported |
| PNG | .png | 5MB | Transparency preserved |
| WebP | .webp | 5MB | Lossless & lossy modes |
| AVIF | .avif | 5MB | Modern format, best compression |

### Output Formats

| Format | Extension | Quality | Use Case |
|--------|-----------|---------|----------|
| WebP | .webp | 85% | Default format, best balance |
| JPEG | .jpg | 85% | Fallback for older browsers |
| AVIF | .avif | 80% | Future-proof, smallest size |

### Size Limitations

| Constraint | Limit | Reason |
|------------|-------|--------|
| Max File Size | 5MB | Prevent server overload |
| Min File Size | 10KB | Ensure usable image quality |
| Max Dimensions | 1024x1024 | Balance quality & processing time |
| Min Dimensions | 64x64 | Maintain minimum usability |
| Aspect Ratio | 1:1 | Consistent avatar display |

**Section sources**
- [imageProcessing.ts:100-200](file://src/lib/imageProcessing.ts#L100-L200)

## Security Measures

The avatar upload system implements multiple layers of security to protect against malicious uploads:

### File Validation

```mermaid
flowchart TD
File["Received File"] --> ExtCheck["Extension Check"]
ExtCheck --> MagicBytes["Magic Bytes Validation"]
MagicBytes --> SizeCheck["Size Validation"]
SizeCheck --> DimensionCheck["Dimension Check"]
DimensionCheck --> MalwareScan["Malware Scan"]
MalwareScan --> Final["Security Approved"]
ExtCheck --> |Invalid| Reject["Reject File"]
MagicBytes --> |Mismatch| Reject
SizeCheck --> |Too Large| Reject
DimensionCheck --> |Invalid| Reject
MalwareScan --> |Threat Found| Reject
```

**Diagram sources**
- [imageProcessing.ts:50-120](file://src/lib/imageProcessing.ts#L50-L120)

### Security Features

| Feature | Implementation | Purpose |
|---------|----------------|---------|
| MIME Type Validation | Magic bytes checking | Prevent format spoofing |
| Size Limits | Hard limits enforced | Prevent DoS attacks |
| Path Traversal Prevention | Sanitized filenames | Block directory traversal |
| XSS Protection | Content-Type validation | Prevent script injection |
| Rate Limiting | Per-user request limits | Prevent abuse |
| Authentication | JWT token validation | Ensure authorized access |
| Authorization | User ownership verification | Prevent unauthorized modifications |

### Access Control

| Action | Requirement | Description |
|--------|-------------|-------------|
| Upload | Authenticated user | Must be logged in |
| Own Avatar | User owns UID | Can only update own avatar |
| Admin Override | Admin role | Can update any user avatar |
| Public Access | Signed URLs | Time-limited access tokens |

## Error Handling

The system provides comprehensive error handling with descriptive messages and appropriate HTTP status codes:

### Common Error Scenarios

| Error Code | HTTP Status | Cause | Resolution |
|------------|-------------|-------|------------|
| INVALID_FORMAT | 400 | Unsupported file type | Convert to supported format |
| FILE_TOO_LARGE | 413 | Exceeds 5MB limit | Compress or resize image |
| FILE_TOO_SMALL | 400 | Below 10KB minimum | Use higher resolution image |
| INVALID_DIMENSIONS | 400 | Non-square or wrong size | Crop to square aspect ratio |
| AUTH_FAILED | 401 | Missing/invalid token | Re-authenticate user |
| FORBIDDEN | 403 | Trying to update other user | Use correct user ID |
| STORAGE_ERROR | 500 | R2 upload failed | Retry or contact support |
| PROCESSING_ERROR | 500 | Image processing failed | Try different image format |

### Error Response Format

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {
      "field": "Specific field that caused error",
      "value": "Invalid value provided",
      "constraints": "Validation constraints"
    },
    "timestamp": "2024-01-15T10:30:00Z",
    "requestId": "req_123456789"
  }
}
```

**Section sources**
- [route.ts:150-250](file://src/app/api/users/[uid]/avatar/route.ts#L150-L250)

## Client Integration Examples

### JavaScript/TypeScript Example

```javascript
// Basic avatar upload with progress tracking
async function uploadAvatar(file, userId, authToken) {
  const formData = new FormData();
  formData.append('file', file);
  
  const response = await fetch(`/api/users/${userId}/avatar`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${authToken}`
    },
    body: formData
  });
  
  if (!response.ok) {
    throw new Error(`Upload failed: ${response.statusText}`);
  }
  
  return await response.json();
}

// With progress tracking
async function uploadAvatarWithProgress(file, userId, authToken) {
  const formData = new FormData();
  formData.append('file', file);
  
  const xhr = new XMLHttpRequest();
  xhr.open('POST', `/api/users/${userId}/avatar`);
  xhr.setRequestHeader('Authorization', `Bearer ${authToken}`);
  
  xhr.upload.onprogress = (event) => {
    if (event.lengthComputable) {
      const percentComplete = (event.loaded / event.total) * 100;
      console.log(`Upload progress: ${percentComplete.toFixed(2)}%`);
    }
  };
  
  return new Promise((resolve, reject) => {
    xhr.onload = () => {
      if (xhr.status === 200) {
        resolve(JSON.parse(xhr.responseText));
      } else {
        reject(new Error(`Upload failed: ${xhr.statusText}`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error'));
    xhr.send(formData);
  });
}
```

### React Component Example

```tsx
// Avatar upload component with preview
function AvatarUpload({ userId, currentAvatar }: Props) {
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  
  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);
    
    // Upload file
    setUploading(true);
    try {
      const result = await uploadAvatar(file, userId, getToken());
      console.log('Avatar uploaded:', result.data.url);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };
  
  return (
    <div className="avatar-upload">
      <img src={preview || currentAvatar} alt="Avatar preview" />
      <input 
        type="file" 
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={handleFileChange}
        disabled={uploading}
      />
      {uploading && <Spinner />}
    </div>
  );
}
```

## Performance Considerations

### Upload Optimization

| Strategy | Implementation | Benefit |
|----------|----------------|---------|
| Client-side Compression | Resize before upload | Reduces bandwidth usage |
| Chunked Uploads | Split large files | Better reliability |
| Parallel Processing | Concurrent requests | Faster overall processing |
| Lazy Loading | Load avatars on demand | Improved page performance |
| Caching | Browser & CDN caching | Reduced server load |

### Processing Optimization

| Technique | Description | Impact |
|-----------|-------------|--------|
| Async Processing | Queue-based processing | Better scalability |
| Image Caching | Cache processed results | Faster subsequent requests |
| Format Detection | Auto-select optimal format | Best compression ratios |
| Progressive Loading | Load low-res first | Improved perceived performance |
| Background Jobs | Offload heavy processing | Responsive API |

### CDN Strategy

| Layer | Purpose | Configuration |
|-------|---------|---------------|
| Browser Cache | Client-side caching | 1 year cache headers |
| Edge Cache | Geographic distribution | Smart cache invalidation |
| Origin Cache | Reduce R2 calls | Conditional requests |
| Prefetching | Preload critical assets | Resource hints |

## Caching Strategies

### Multi-layer Caching Architecture

```mermaid
graph LR
Client["Client Browser"] --> Edge["Edge Cache<br/>Cloudflare CDN"]
Edge --> Origin["Origin Server"]
Origin --> R2["R2 Storage"]
subgraph "Cache Layers"
Client --> |1 year| LocalCache["Local Storage"]
Edge --> |1 hour| EdgeCache["Edge Cache"]
Origin --> |5 minutes| AppCache["Application Cache"]
end
subgraph "Invalidation"
NewUpload["New Upload"] --> Invalidate["Invalidate Old Cache"]
Invalidate --> Edge
Invalidate --> Client
end
```

**Diagram sources**
- [r2.ts:80-150](file://src/lib/r2.ts#L80-L150)

### Cache Configuration

| Cache Level | Duration | Invalidation Strategy |
|-------------|----------|----------------------|
| Browser Cache | 1 year | Cache-busting URLs |
| CDN Cache | 1 hour | Tag-based invalidation |
| API Cache | 5 minutes | TTL-based expiration |
| Database Cache | 10 minutes | Event-driven updates |

### Cache Invalidation

When a new avatar is uploaded:

1. **Immediate Invalidation**: Clear all cached versions of the old avatar
2. **Stale-While-Revalidate**: Serve cached content while updating
3. **Graceful Degradation**: Fall back to original if optimized version unavailable
4. **Background Refresh**: Update caches asynchronously

## Troubleshooting Guide

### Common Issues and Solutions

| Issue | Symptoms | Solution |
|-------|----------|----------|
| Upload Timeout | Request hangs after submission | Check network connectivity, reduce file size |
| Corrupted Images | Display errors or blank images | Verify file integrity, re-upload |
| Slow Uploads | Progress bar moves slowly | Optimize image size, check bandwidth |
| Permission Errors | 403 Forbidden responses | Verify user authentication and ownership |
| Storage Quota | 507 Insufficient Storage | Upgrade plan or clean up old files |
| CORS Errors | Cross-origin request blocked | Configure CORS headers properly |

### Debugging Steps

1. **Check Network Tab**: Verify request/response payloads
2. **Review Console Logs**: Look for JavaScript errors
3. **Inspect Headers**: Confirm authentication and content types
4. **Test File Validity**: Validate image format and size
5. **Monitor API Responses**: Check error messages and status codes
6. **Verify Permissions**: Ensure user has proper access rights

### Monitoring and Logging

| Metric | Importance | Collection Method |
|--------|------------|-------------------|
| Upload Success Rate | High | API response monitoring |
| Average Upload Time | Medium | Performance metrics |
| Error Rates by Type | High | Error tracking services |
| Storage Usage | Medium | R2 dashboard analytics |
| CDN Hit Ratio | High | Cloudflare analytics |
| Memory Usage | Medium | Application profiling |

**Section sources**
- [route.ts:200-300](file://src/app/api/users/[uid]/avatar/route.ts#L200-L300)

## Conclusion

The Avatar Upload API provides a robust, secure, and performant solution for handling user profile images. By combining client-side optimizations, comprehensive server-side validation, efficient image processing, and cloud storage integration, the system delivers an excellent user experience while maintaining high security standards.

Key benefits include:

- **Security**: Multi-layer validation and authorization
- **Performance**: Optimized processing and CDN delivery
- **Scalability**: Cloud-native architecture with horizontal scaling
- **Reliability**: Comprehensive error handling and monitoring
- **Flexibility**: Support for multiple formats and customization options

The system is designed to handle high volumes of uploads while maintaining consistent performance and security across all interactions.