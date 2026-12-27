from django.db import models as m

class Plan(m.Model):
    user = m.CharField(max_length=64, primary_key=True)
    name = m.CharField(max_length=40)
    cue = m.CharField(max_length=80)
    mins = m.PositiveSmallIntegerField(default=10)
    reward = m.CharField(max_length=80, blank=True)

class Course(m.Model):
    user = m.CharField(max_length=64, db_index=True)
    name = m.CharField(max_length=80)
    exam = m.DateField()
    notes = m.TextField()

class Card(m.Model):
    course = m.ForeignKey(Course, m.CASCADE, related_name="cards")
    prompt = m.TextField()
    answer = m.CharField(max_length=200)
    box = m.PositiveSmallIntegerField(default=0)
    due = m.DateField()

class Group(m.Model):
    code = m.CharField(max_length=12, unique=True)
    name = m.CharField(max_length=40)

class Member(m.Model):
    user = m.CharField(max_length=64, primary_key=True)
    group = m.ForeignKey(Group, m.CASCADE)

class Activity(m.Model):
    user = m.CharField(max_length=64, db_index=True)
    date = m.DateField()
    mins = m.PositiveSmallIntegerField(default=0)
    xp = m.PositiveSmallIntegerField(default=0)
