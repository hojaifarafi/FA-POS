<?php

namespace App\Enums;

enum ExpenseCategory: string
{
    case Rent = 'rent';
    case Electricity = 'electricity';
    case Salary = 'salary';
    case Utilities = 'utilities';
    case Maintenance = 'maintenance';
    case Other = 'other';
}
