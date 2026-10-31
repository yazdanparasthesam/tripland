#!/usr/bin/env python3
"""Run Django's administrative commands for the Tripland backend."""
import os
import sys


def main():
    """Load project settings and dispatch the command supplied on the CLI."""
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
    from django.core.management import execute_from_command_line
    execute_from_command_line(sys.argv)


if __name__ == '__main__':
    main()
