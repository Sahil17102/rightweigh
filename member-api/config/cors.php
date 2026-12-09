<?php

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_values(array_unique(array_filter(array_merge(
        [
            'https://rightweigh-1.onrender.com',
            'https://rightweigh-1-membership.onrender.com',
            'https://rightweigh-1trainer.onrender.com',
            'https://rightweigh-1branchadmin.onrender.com',
            'https://rightweigh-1superadmin.onrender.com',
        ],
        ['http://localhost:5173'],
        array_map('trim', explode(',', (string) env('CORS_ALLOWED_ORIGINS', ''))),
    )))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 600,
    'supports_credentials' => false,
];
