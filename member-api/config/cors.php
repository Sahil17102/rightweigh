<?php

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_filter(array_map('trim', explode(',', env('CORS_ALLOWED_ORIGINS', implode(',', [
        'http://localhost:5173',
        'https://rightweigh-1.onrender.com',
        'https://rightweigh-1-membership.onrender.com',
        'https://rightweigh-1trainer.onrender.com',
        'https://rightweigh-1branchadmin.onrender.com',
        'https://rightweigh-1superadmin.onrender.com',
    ]))))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 600,
    'supports_credentials' => false,
];
